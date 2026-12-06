import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { MongoClient, ObjectId } from "mongodb";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = express();
const production = process.env.NODE_ENV === "production";
const secret =
  process.env.JWT_SECRET || (production ? "" : "stockcontrol-desarrollo-local");

if (!secret || (production && secret.length < 32)) {
  throw new Error("Configura JWT_SECRET seguro.");
}
if (production && !process.env.MONGODB_URI) {
  throw new Error("Configura MONGODB_URI.");
}

app.use(express.json({ limit: "32kb" }));
if (!production) app.use(cors());

let db = null;
let local = { users: [], products: [] };

const archivo = process.env.LOCAL_DATA_FILE
  ? resolve(process.env.LOCAL_DATA_FILE)
  : join(root, ".local-data.json");

const guardar = () => writeFile(archivo, JSON.stringify(local, null, 2));

if (process.env.MONGODB_URI) {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();

  const database = client.db(process.env.MONGODB_DB || "stockcontrol");

  db = {
    users: database.collection("users"),
    products: database.collection("products"),
  };

  await db.users.createIndex({ email: 1 }, { unique: true });

  const expresionSkuNormalizado = {
    $toUpper: {
      $trim: {
        input: {
          $convert: {
            input: "$sku",
            to: "string",
            onError: "",
            onNull: "",
          },
        },
      },
    },
  };

  const skuDuplicado = await db.products
    .aggregate([
      {
        $project: {
          skuNormalizado: expresionSkuNormalizado,
        },
      },
      { $group: { _id: "$skuNormalizado", cantidad: { $sum: 1 } } },
      { $match: { cantidad: { $gt: 1 } } },
      { $limit: 1 },
    ])
    .next();

  if (skuDuplicado) {
    throw new Error(
      `No se puede compartir el inventario: el SKU ${skuDuplicado._id} está duplicado. Corrige los duplicados antes de iniciar.`,
    );
  }

  await db.products.updateMany({}, [
    {
      $set: {
        sku: expresionSkuNormalizado,
        createdBy: { $ifNull: ["$createdBy", "$ownerId"] },
      },
    },
    { $unset: "ownerId" },
  ]);

  let indicesProductos = [];

  try {
    indicesProductos = await db.products.indexes();
  } catch (err) {
    if (err.code !== 26 && err.codeName !== "NamespaceNotFound") throw err;
  }
  const indiceSkuGlobal = indicesProductos.find(
    (indice) =>
      indice.unique === true &&
      Object.keys(indice.key).length === 1 &&
      indice.key.sku === 1,
  );

  for (const indice of indicesProductos) {
    const esIndiceAnterior =
      Object.keys(indice.key).length === 2 &&
      indice.key.ownerId === 1 &&
      indice.key.sku === 1;
    const esSkuNoUnico =
      Object.keys(indice.key).length === 1 &&
      indice.key.sku === 1 &&
      indice.unique !== true;

    if (esIndiceAnterior || esSkuNoUnico) {
      await db.products.dropIndex(indice.name);
    }
  }

  if (!indiceSkuGlobal) {
    await db.products.createIndex(
      { sku: 1 },
      { unique: true, name: "sku_global_unique" },
    );
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (
    adminEmail &&
    !(await db.users.findOne({
      role: "admin",
      active: { $ne: false },
    }))
  ) {
    await db.users.updateOne(
      { email: adminEmail },
      { $set: { role: "admin", active: true } },
    );
  }
} else {
  try {
    local = JSON.parse(await readFile(archivo, "utf8"));
  } catch {
    local = { users: [], products: [] };
  }

  local.users ||= [];
  local.products ||= [];

  const skusLocales = new Set();
  let datosLocalesModificados = false;

  for (const producto of local.products) {
    const skuNormalizado = String(producto.sku || "")
      .trim()
      .toUpperCase();

    if (skusLocales.has(skuNormalizado)) {
      throw new Error(
        `No se puede compartir el inventario: el SKU ${skuNormalizado} está duplicado. Corrige los duplicados antes de iniciar.`,
      );
    }

    skusLocales.add(skuNormalizado);

    if (producto.sku !== skuNormalizado) {
      producto.sku = skuNormalizado;
      datosLocalesModificados = true;
    }

    if (!producto.createdBy && producto.ownerId) {
      producto.createdBy = producto.ownerId;
      datosLocalesModificados = true;
    }

    if (Object.hasOwn(producto, "ownerId")) {
      delete producto.ownerId;
      datosLocalesModificados = true;
    }
  }

  if (local.users.length > 0 && !local.users.some((u) => u.role === "admin")) {
    local.users[0].role = "admin";
    local.users[0].active = true;
    datosLocalesModificados = true;
  }

  if (datosLocalesModificados) await guardar();

  console.log("Modo desarrollo: almacenamiento JSON local.");
}

const id = (item) => String(item._id ?? item.id);

const usuarioPublico = (u) => ({
  id: id(u),
  name: u.name,
  email: u.email,
  role: u.role || "operator",
  active: u.active !== false,
});

const productoPublico = (p) => ({
  id: id(p),
  name: p.name,
  sku: p.sku,
  category: p.category,
  price: p.price,
  stock: p.stock,
  minimumStock: p.minimumStock,
  description: p.description || "",
  createdAt: p.createdAt,
});

const fallo = (res, status, message) => res.status(status).json({ message });

const version = (u) => (Number.isInteger(u.tokenVersion) ? u.tokenVersion : 0);

const firmar = (u) =>
  jwt.sign({ sub: id(u), ver: version(u) }, secret, { expiresIn: "8h" });

const correoValido = (email) =>
  typeof email === "string" &&
  email.length <= 160 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const nombreValido = (nombre) =>
  typeof nombre === "string" &&
  nombre.trim().length >= 2 &&
  nombre.trim().length <= 80;

const claveValida = (clave) =>
  typeof clave === "string" && clave.length >= 8 && clave.length <= 128;

const rolValido = (rol) => ["admin", "operator"].includes(rol);

async function buscarCorreo(email) {
  return db
    ? db.users.findOne({ email })
    : local.users.find((u) => u.email === email);
}

async function buscarId(userId) {
  if (db) {
    if (!ObjectId.isValid(userId)) return null;
    return db.users.findOne({
      _id: new ObjectId(userId),
    });
  }

  return local.users.find((u) => u.id === userId);
}

async function actualizarUsuario(usuario, cambios) {
  if (db) {
    await db.users.updateOne({ _id: usuario._id }, { $set: cambios });
  } else {
    Object.assign(usuario, cambios);
    await guardar();
  }
}

async function crearUsuario(datos) {
  const usuario = {
    ...datos,
    tokenVersion: 0,
    createdAt: new Date().toISOString(),
  };

  if (db) {
    const resultado = await db.users.insertOne(usuario);
    usuario._id = resultado.insertedId;
  } else {
    usuario.id = randomUUID();
    local.users.push(usuario);
    await guardar();
  }

  return usuario;
}

async function cantidadAdministradores() {
  return db
    ? db.users.countDocuments({
        role: "admin",
        active: { $ne: false },
      })
    : local.users.filter((u) => u.role === "admin" && u.active !== false)
        .length;
}

async function cantidadUsuarios() {
  return db ? db.users.countDocuments() : local.users.length;
}

async function autenticar(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

  try {
    const payload = jwt.verify(token, secret);
    const usuario = await buscarId(String(payload.sub || ""));

    if (
      !usuario ||
      usuario.active === false ||
      version(usuario) !== Number(payload.ver ?? 0)
    ) {
      return fallo(res, 401, "Inicia sesión para continuar.");
    }

    req.user = usuario;
    req.userId = id(usuario);
    next();
  } catch {
    return fallo(res, 401, "Inicia sesión para continuar.");
  }
}

function soloAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return fallo(
      res,
      403,
      "Esta acción requiere permisos de administrador.",
    );
  }
  next();
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// REGISTRO E INICIO DE SESIÓN

app.get("/api/auth/setup-status", async (_req, res, next) => {
  try {
    res.json({ registrationOpen: (await cantidadUsuarios()) === 0 });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const password = req.body.password;

    if (!nombreValido(name) || !correoValido(email) || !claveValida(password)) {
      return fallo(res, 400, "Revisa los datos del registro.");
    }

    const cantidad = await cantidadUsuarios();

    if (cantidad > 0) {
      return fallo(
        res,
        403,
        "El registro público está cerrado. Solicita una cuenta al administrador.",
      );
    }

    if (await buscarCorreo(email)) {
      return fallo(res, 409, "Este correo ya está registrado.");
    }

    const codigo = process.env.ADMIN_SETUP_CODE || "";

    if (
      production &&
      cantidad === 0 &&
      (codigo.length < 16 || req.body.setupCode !== codigo)
    ) {
      return fallo(
        res,
        403,
        "Ingresa el código de instalación del administrador.",
      );
    }

    const primerAdmin =
      cantidad === 0 && (!production || req.body.setupCode === codigo);

    const usuario = await crearUsuario({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: primerAdmin ? "admin" : "operator",
      active: true,
    });

    res.status(201).json({
      token: firmar(usuario),
      user: usuarioPublico(usuario),
    });
  } catch (err) {
    if (err.code === 11000) {
      return fallo(res, 409, "Correo ya registrado.");
    }
    next(err);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const usuario = await buscarCorreo(email);

    if (
      !usuario ||
      usuario.active === false ||
      typeof req.body.password !== "string" ||
      !(await bcrypt.compare(req.body.password, usuario.passwordHash))
    ) {
      return fallo(res, 401, "Correo o contraseña incorrectos.");
    }

    res.json({
      token: firmar(usuario),
      user: usuarioPublico(usuario),
    });
  } catch (err) {
    next(err);
  }
});

// ADMINISTRACIÓN DE USUARIOS

app.get("/api/admin/users", autenticar, soloAdmin, async (_req, res, next) => {
  try {
    const usuarios = db
      ? await db.users.find().sort({ name: 1 }).toArray()
      : [...local.users].sort((a, b) => a.name.localeCompare(b.name));

    res.json(usuarios.map(usuarioPublico));
  } catch (err) {
    next(err);
  }
});

app.post("/api/admin/users", autenticar, soloAdmin, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const { password, role = "operator" } = req.body;

    if (
      !nombreValido(name) ||
      !correoValido(email) ||
      !claveValida(password) ||
      !rolValido(role)
    ) {
      return fallo(res, 400, "Revisa los datos del usuario.");
    }

    if (await buscarCorreo(email)) {
      return fallo(res, 409, "El correo ya está registrado.");
    }

    const usuario = await crearUsuario({
      name,
      email,
      role,
      active: true,
      passwordHash: await bcrypt.hash(password, 12),
    });

    res.status(201).json({
      user: usuarioPublico(usuario),
    });
  } catch (err) {
    if (err.code === 11000) {
      return fallo(res, 409, "Correo ya registrado.");
    }
    next(err);
  }
});

app.patch(
  "/api/admin/users/:id",
  autenticar,
  soloAdmin,
  async (req, res, next) => {
    try {
      const usuario = await buscarId(req.params.id);

      if (!usuario) {
        return fallo(res, 404, "Usuario no encontrado.");
      }

      const name = String(req.body.name || "").trim();
      const { role, active } = req.body;

      if (
        !nombreValido(name) ||
        !rolValido(role) ||
        typeof active !== "boolean"
      ) {
        return fallo(res, 400, "Revisa nombre, rol y estado.");
      }

      if (id(usuario) === req.userId && (role !== "admin" || !active)) {
        return fallo(
          res,
          400,
          "No puedes quitarte permisos ni desactivar tu cuenta.",
        );
      }

      if (
        usuario.role === "admin" &&
        usuario.active !== false &&
        (role !== "admin" || !active) &&
        (await cantidadAdministradores()) <= 1
      ) {
        return fallo(res, 400, "Debe existir un administrador activo.");
      }

      const cambios = { name, role, active };

      if (usuario.role !== role || (usuario.active !== false) !== active) {
        cambios.tokenVersion = version(usuario) + 1;
      }

      await actualizarUsuario(usuario, cambios);

      res.json({
        user: usuarioPublico({
          ...usuario,
          ...cambios,
        }),
      });
    } catch (err) {
      next(err);
    }
  },
);

app.put(
  "/api/admin/users/:id/password",
  autenticar,
  soloAdmin,
  async (req, res, next) => {
    try {
      const usuario = await buscarId(req.params.id);

      if (!usuario) {
        return fallo(res, 404, "Usuario no encontrado.");
      }

      const password = req.body.password;

      if (!claveValida(password)) {
        return fallo(res, 400, "Contraseña de 8 a 128 caracteres.");
      }

      await actualizarUsuario(usuario, {
        passwordHash: await bcrypt.hash(password, 12),
        tokenVersion: version(usuario) + 1,
      });

      res.json({
        message: "Contraseña restablecida.",
      });
    } catch (err) {
      next(err);
    }
  },
);

app.delete(
  "/api/admin/users/:id",
  autenticar,
  soloAdmin,
  async (req, res, next) => {
    try {
      const usuario = await buscarId(req.params.id);

      if (!usuario) {
        return fallo(res, 404, "Usuario no encontrado.");
      }

      if (id(usuario) === req.userId) {
        return fallo(res, 400, "No puedes eliminar tu propia cuenta.");
      }

      if (usuario.role === "admin") {
        return fallo(
          res,
          400,
          "Cambia el rol a Operador antes de eliminar esta cuenta.",
        );
      }

      if (db) {
        const resultado = await db.users.deleteOne({ _id: usuario._id });

        if (resultado.deletedCount === 0) {
          return fallo(res, 404, "Usuario no encontrado.");
        }
      } else {
        const indice = local.users.findIndex(
          (item) => item.id === req.params.id,
        );

        if (indice < 0) {
          return fallo(res, 404, "Usuario no encontrado.");
        }

        local.users.splice(indice, 1);
        await guardar();
      }

      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

// MI CUENTA

app.get("/api/users/me", autenticar, (req, res) => {
  res.json({ user: usuarioPublico(req.user) });
});

app.patch("/api/users/me", autenticar, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();

    if (!nombreValido(name)) {
      return fallo(res, 400, "Nombre no válido.");
    }

    await actualizarUsuario(req.user, { name });

    res.json({
      user: usuarioPublico({
        ...req.user,
        name,
      }),
    });
  } catch (err) {
    next(err);
  }
});

app.put("/api/auth/password", autenticar, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (typeof currentPassword !== "string" || !claveValida(newPassword)) {
      return fallo(res, 400, "Revisa las contraseñas.");
    }

    if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
      return fallo(res, 401, "Contraseña actual incorrecta.");
    }

    if (await bcrypt.compare(newPassword, req.user.passwordHash)) {
      return fallo(res, 400, "La contraseña nueva debe ser diferente.");
    }

    await actualizarUsuario(req.user, {
      passwordHash: await bcrypt.hash(newPassword, 12),
      tokenVersion: version(req.user) + 1,
    });

    res.json({
      message: "Contraseña actualizada.",
    });
  } catch (err) {
    next(err);
  }
});

// INVENTARIO

app.get("/api/products", autenticar, async (_req, res, next) => {
  try {
    const productos = db
      ? await db.products
          .find({})
          .sort({ createdAt: -1 })
          .toArray()
      : [...local.products].reverse();

    res.json(productos.map(productoPublico));
  } catch (err) {
    next(err);
  }
});

function validarProducto(datos) {
  const name = String(datos.name || "").trim();
  const sku = String(datos.sku || "")
    .trim()
    .toUpperCase();
  const category = String(datos.category || "").trim();
  const description = String(datos.description || "").trim();

  const price = Number(datos.price);
  const stock = Number(datos.stock);
  const minimumStock = Number(datos.minimumStock);

  if (
    !name ||
    name.length > 100 ||
    !sku ||
    sku.length > 40 ||
    !category ||
    category.length > 60 ||
    description.length > 500 ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(minimumStock) ||
    minimumStock < 0
  ) {
    throw new Error("Revisa nombre, código, categoría, precio y existencias.");
  }

  return {
    name,
    sku,
    category,
    description,
    price,
    stock,
    minimumStock,
  };
}

app.post("/api/products", autenticar, async (req, res, next) => {
  try {
    const datos = validarProducto(req.body);

    const existe = db
      ? await db.products.findOne({
          sku: datos.sku,
        })
      : local.products.find((p) => p.sku === datos.sku);

    if (existe) {
      return fallo(res, 409, "Ya existe un producto con ese SKU.");
    }

    const producto = {
      ...datos,
      createdBy: req.userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (db) {
      const resultado = await db.products.insertOne(producto);
      producto._id = resultado.insertedId;
    } else {
      producto.id = randomUUID();
      local.products.push(producto);
      await guardar();
    }

    res.status(201).json(productoPublico(producto));
  } catch (err) {
    if (err.code === 11000) {
      return fallo(res, 409, "SKU duplicado.");
    }
    if (err.message.startsWith("Revisa")) {
      return fallo(res, 400, err.message);
    }
    next(err);
  }
});

app.put("/api/products/:id", autenticar, async (req, res, next) => {
  try {
    const datos = validarProducto(req.body);
    const cambios = {
      ...datos,
      updatedAt: new Date().toISOString(),
      updatedBy: req.userId,
    };
    let producto;

    if (db) {
      if (!ObjectId.isValid(req.params.id)) {
        return fallo(res, 404, "Producto no encontrado.");
      }

      producto = await db.products.findOneAndUpdate(
        {
          _id: new ObjectId(req.params.id),
        },
        { $set: cambios },
        { returnDocument: "after" },
      );
    } else {
      producto = local.products.find((p) => p.id === req.params.id);

      if (producto) {
        const duplicado = local.products.some(
          (p) => p.id !== producto.id && p.sku === datos.sku,
        );

        if (duplicado) {
          return fallo(res, 409, "SKU duplicado.");
        }

        Object.assign(producto, cambios);
        await guardar();
      }
    }

    if (!producto) {
      return fallo(res, 404, "Producto no encontrado.");
    }

    res.json(productoPublico(producto));
  } catch (err) {
    if (err.code === 11000) {
      return fallo(res, 409, "SKU duplicado.");
    }
    if (err.message.startsWith("Revisa")) {
      return fallo(res, 400, err.message);
    }
    next(err);
  }
});

app.delete(
  "/api/products/:id",
  autenticar,
  soloAdmin,
  async (req, res, next) => {
    try {
      let eliminado = false;

      if (db) {
        if (!ObjectId.isValid(req.params.id)) {
          return fallo(res, 404, "Producto no encontrado.");
        }

        const resultado = await db.products.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        eliminado = resultado.deletedCount > 0;
      } else {
        const indice = local.products.findIndex((p) => p.id === req.params.id);

        if (indice >= 0) {
          local.products.splice(indice, 1);
          await guardar();
          eliminado = true;
        }
      }

      if (!eliminado) {
        return fallo(res, 404, "Producto no encontrado.");
      }

      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

// PUBLICACIÓN WEB

const dist = join(root, "client", "dist");
app.use(express.static(dist));

app.get(/^(?!\/api\/).*/, (_req, res) => {
  res.sendFile(join(dist, "index.html"));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  fallo(res, 500, "Ocurrió un error inesperado.");
});

const port = Number(process.env.PORT || 3000);

if (process.env.NODE_ENV !== "test") {
  app.listen(port, "0.0.0.0", () => {
    console.log(`StockControl iniciado en http://localhost:${port}`);
  });
}

export { app };
