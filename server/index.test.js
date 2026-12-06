import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import test from "node:test";

test("permisos, inventario compartido y eliminación de usuarios", async () => {
  const carpetaTemporal = await mkdtemp(join(tmpdir(), "stockcontrol-test-"));
  const archivoDatos = join(carpetaTemporal, "datos.json");

  await writeFile(
    archivoDatos,
    JSON.stringify({
      users: [],
      products: [
        {
          id: "producto-legado",
          ownerId: "usuario-legado",
          name: "Producto legado",
          sku: " leg-001 ",
          category: "Pruebas",
          price: 10,
          stock: 1,
          minimumStock: 0,
          description: "Producto creado antes del inventario compartido",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    }),
  );

  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "stockcontrol-pruebas-integracion-seguras";
  process.env.MONGODB_URI = "";
  process.env.LOCAL_DATA_FILE = archivoDatos;

  const { app } = await import("./index.js");
  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");

  const direccion = servidor.address();
  const baseUrl = `http://127.0.0.1:${direccion.port}/api`;

  async function solicitar(ruta, { method = "GET", token, body } = {}) {
    const respuesta = await fetch(`${baseUrl}${ruta}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const datos =
      respuesta.status === 204
        ? null
        : await respuesta.json().catch(() => null);

    return { status: respuesta.status, data: datos };
  }

  try {
    const datosMigrados = JSON.parse(await readFile(archivoDatos, "utf8"));
    assert.equal(datosMigrados.products[0].sku, "LEG-001");
    assert.equal(datosMigrados.products[0].createdBy, "usuario-legado");
    assert.equal(Object.hasOwn(datosMigrados.products[0], "ownerId"), false);

    const estadoInicial = await solicitar("/auth/setup-status");
    assert.equal(estadoInicial.status, 200);
    assert.equal(estadoInicial.data.registrationOpen, true);

    const registroAdmin = await solicitar("/auth/register", {
      method: "POST",
      body: {
        name: "Administradora Principal",
        email: "admin@example.com",
        password: "AdminPass123!",
      },
    });
    assert.equal(registroAdmin.status, 201);
    assert.equal(registroAdmin.data.user.role, "admin");

    const admin = registroAdmin.data.user;
    const tokenAdmin = registroAdmin.data.token;

    const estadoConfigurado = await solicitar("/auth/setup-status");
    assert.equal(estadoConfigurado.data.registrationOpen, true);

    const registroPublico = await solicitar("/auth/register", {
      method: "POST",
      body: {
        name: "Registro público",
        email: "publico@example.com",
        password: "PublicPass123!",
      },
    });
    assert.equal(registroPublico.status, 201);
    assert.equal(registroPublico.data.user.role, "operator");

    const crearOperador = await solicitar("/admin/users", {
      method: "POST",
      token: tokenAdmin,
      body: {
        name: "Operador de Bodega",
        email: "operador@example.com",
        password: "OperatorPass123!",
        role: "operator",
      },
    });
    assert.equal(crearOperador.status, 201);
    const operador = crearOperador.data.user;

    const crearAdminSecundario = await solicitar("/admin/users", {
      method: "POST",
      token: tokenAdmin,
      body: {
        name: "Administrador Secundario",
        email: "segundo-admin@example.com",
        password: "SecondAdmin123!",
        role: "admin",
      },
    });
    assert.equal(crearAdminSecundario.status, 201);

    const borrarAdminDirectamente = await solicitar(
      `/admin/users/${crearAdminSecundario.data.user.id}`,
      { method: "DELETE", token: tokenAdmin },
    );
    assert.equal(borrarAdminDirectamente.status, 400);

    const degradarAdminSecundario = await solicitar(
      `/admin/users/${crearAdminSecundario.data.user.id}`,
      {
        method: "PATCH",
        token: tokenAdmin,
        body: {
          name: crearAdminSecundario.data.user.name,
          role: "operator",
          active: true,
        },
      },
    );
    assert.equal(degradarAdminSecundario.status, 200);

    const borrarAdminDegradado = await solicitar(
      `/admin/users/${crearAdminSecundario.data.user.id}`,
      { method: "DELETE", token: tokenAdmin },
    );
    assert.equal(borrarAdminDegradado.status, 204);

    const loginOperador = await solicitar("/auth/login", {
      method: "POST",
      body: {
        email: "operador@example.com",
        password: "OperatorPass123!",
      },
    });
    assert.equal(loginOperador.status, 200);
    const tokenOperador = loginOperador.data.token;

    const productoBase = {
      name: "Monitor compartido",
      sku: "MON-001",
      category: "Pantallas",
      price: 350,
      stock: 10,
      minimumStock: 2,
      description: "Producto visible para todo el equipo",
    };

    const crearProductoAdmin = await solicitar("/products", {
      method: "POST",
      token: tokenAdmin,
      body: productoBase,
    });
    assert.equal(crearProductoAdmin.status, 201);

    const inventarioOperador = await solicitar("/products", {
      token: tokenOperador,
    });
    assert.equal(inventarioOperador.status, 200);
    assert.equal(inventarioOperador.data.length, 2);
    assert.ok(
      inventarioOperador.data.some((producto) => producto.sku === "MON-001"),
    );
    assert.ok(
      inventarioOperador.data.some((producto) => producto.sku === "LEG-001"),
    );

    const actualizarComoOperador = await solicitar(
      `/products/${crearProductoAdmin.data.id}`,
      {
        method: "PUT",
        token: tokenOperador,
        body: { ...productoBase, stock: 7 },
      },
    );
    assert.equal(actualizarComoOperador.status, 200);
    assert.equal(actualizarComoOperador.data.stock, 7);

    const productoOperador = await solicitar("/products", {
      method: "POST",
      token: tokenOperador,
      body: {
        ...productoBase,
        name: "Teclado compartido",
        sku: "TEC-001",
        category: "Accesorios",
        price: 40,
      },
    });
    assert.equal(productoOperador.status, 201);

    const skuGlobalDuplicado = await solicitar("/products", {
      method: "POST",
      token: tokenOperador,
      body: productoBase,
    });
    assert.equal(skuGlobalDuplicado.status, 409);

    const skuDuplicadoAlEditar = await solicitar(
      `/products/${productoOperador.data.id}`,
      {
        method: "PUT",
        token: tokenOperador,
        body: { ...productoBase, name: "Intento duplicado" },
      },
    );
    assert.equal(skuDuplicadoAlEditar.status, 409);

    const borrarProductoComoOperador = await solicitar(
      `/products/${crearProductoAdmin.data.id}`,
      { method: "DELETE", token: tokenOperador },
    );
    assert.equal(borrarProductoComoOperador.status, 403);

    const administrarComoOperador = await solicitar("/admin/users", {
      token: tokenOperador,
    });
    assert.equal(administrarComoOperador.status, 403);

    const eliminarComoOperador = await solicitar(`/admin/users/${admin.id}`, {
      method: "DELETE",
      token: tokenOperador,
    });
    assert.equal(eliminarComoOperador.status, 403);

    const autoEliminarAdmin = await solicitar(`/admin/users/${admin.id}`, {
      method: "DELETE",
      token: tokenAdmin,
    });
    assert.equal(autoEliminarAdmin.status, 400);

    const eliminarInexistente = await solicitar(
      "/admin/users/usuario-inexistente",
      { method: "DELETE", token: tokenAdmin },
    );
    assert.equal(eliminarInexistente.status, 404);

    const eliminarOperador = await solicitar(`/admin/users/${operador.id}`, {
      method: "DELETE",
      token: tokenAdmin,
    });
    assert.equal(eliminarOperador.status, 204);

    const tokenEliminado = await solicitar("/products", {
      token: tokenOperador,
    });
    assert.equal(tokenEliminado.status, 401);

    const inventarioConservado = await solicitar("/products", {
      token: tokenAdmin,
    });
    assert.equal(inventarioConservado.status, 200);
    assert.equal(inventarioConservado.data.length, 3);
    assert.ok(
      inventarioConservado.data.some((producto) => producto.sku === "TEC-001"),
    );

    const sinAutenticacion = await solicitar("/products", {
      method: "POST",
      body: productoBase,
    });
    assert.equal(sinAutenticacion.status, 401);

    const eliminarProductoAdmin = await solicitar(
      `/products/${crearProductoAdmin.data.id}`,
      { method: "DELETE", token: tokenAdmin },
    );
    assert.equal(eliminarProductoAdmin.status, 204);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
    await rm(carpetaTemporal, { recursive: true, force: true });
  }
});
