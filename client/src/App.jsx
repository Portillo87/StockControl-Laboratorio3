import { useEffect, useState } from "react";
import SettingsPanel from "./SettingsPanel.jsx";
import "./style.css";
import {
  Boxes,
  Package,
  LayoutDashboard,
  Settings,
  LogOut,
  Plus,
  Search,
  Pencil,
  Trash2,
  AlertTriangle,
  X,
  ShieldCheck,
} from "lucide-react";


const productoVacio = {
  name: "",
  sku: "",
  category: "",
  price: "",
  stock: "",
  minimumStock: "",
  description: "",
};

const api = async (ruta, opciones = {}, token = "") => {
  let respuesta;

  try {
    respuesta = await fetch(`/api${ruta}`, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opciones.headers,
      },
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }

  const datos =
    respuesta.status === 204 ? null : await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(datos?.message || `Error ${respuesta.status}`);
  }

  return datos;
};

function obtenerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("sc_user") || "null");
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("sc_token") || "",
  );
  const [user, setUser] = useState(obtenerUsuario);
  const [vista, setVista] = useState("inventory");

  const [modoAuth, setModoAuth] = useState("login");
  const [registroDisponible, setRegistroDisponible] = useState(false);
  const [errorRegistro, setErrorRegistro] = useState("");
  const [reintentoRegistro, setReintentoRegistro] = useState(0);
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
    setupCode: "",
  });

  const [productos, setProductos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [form, setForm] = useState(productoVacio);
  const [editando, setEditando] = useState(null);
  const [modal, setModal] = useState(false);

  const [usuarios, setUsuarios] = useState([]);
  const [errorUsuarios, setErrorUsuarios] = useState("");

  const [perfil, setPerfil] = useState({ name: "" });
  const [claveForm, setClaveForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [errorCuenta, setErrorCuenta] = useState("");
  const [mensajeCuenta, setMensajeCuenta] = useState("");
  const [procesandoCuenta, setProcesandoCuenta] = useState(false);

  const [error, setError] = useState("");
  const [mensajeAuth, setMensajeAuth] = useState("");
  const [cargando, setCargando] = useState(false);

  function guardarSesion(usuario, nuevoToken) {
    localStorage.setItem("sc_token", nuevoToken);
    localStorage.setItem("sc_user", JSON.stringify(usuario));
    setUser(usuario);
    setToken(nuevoToken);
    setPerfil({ name: usuario.name });
  }

  function actualizarUsuario(usuario) {
    localStorage.setItem("sc_user", JSON.stringify(usuario));
    setUser(usuario);
    setPerfil({ name: usuario.name });
  }

  function cerrarSesion(mensaje = "") {
    localStorage.removeItem("sc_token");
    localStorage.removeItem("sc_user");
    setToken("");
    setUser(null);
    setProductos([]);
    setUsuarios([]);
    setVista("inventory");
    setModal(false);
    setError("");
    setMensajeAuth(mensaje);
  }

  useEffect(() => {
    if (token) return undefined;

    let vigente = true;

    api("/auth/setup-status")
      .then((datos) => {
        if (vigente) {
          setRegistroDisponible(datos.registrationOpen === true);
          setErrorRegistro("");
        }
      })
      .catch(() => {
        if (vigente) {
          setRegistroDisponible(false);
          setErrorRegistro(
            "No se pudo verificar la configuración inicial del sistema.",
          );
        }
      });

    return () => {
      vigente = false;
    };
  }, [token, reintentoRegistro]);

  async function cargarProductos() {
    if (!token) return;

    try {
      const datos = await api("/products", {}, token);
      setProductos(datos);
    } catch (err) {
      if (err.message.includes("sesión")) {
        cerrarSesion();
      } else {
        setError(err.message);
      }
    }
  }

  async function cargarPerfil() {
    if (!token) return;

    try {
      const datos = await api("/users/me", {}, token);
      actualizarUsuario(datos.user || datos);
    } catch (err) {
      if (err.message.includes("sesión")) {
        cerrarSesion();
      } else {
        setErrorCuenta(err.message);
      }
    }
  }

  async function cargarUsuarios() {
    if (!token || user?.role !== "admin") return false;

    try {
      setErrorUsuarios("");
      const datos = await api("/admin/users", {}, token);
      setUsuarios(datos);
      return true;
    } catch (err) {
      setErrorUsuarios(err.message);
      return false;
    }
  }

  useEffect(() => {
    if (token) {
      cargarProductos();
      cargarPerfil();
    }
  }, [token]);

  useEffect(() => {
    if (token && vista === "settings" && user?.role === "admin") {
      cargarUsuarios();
    }
  }, [token, vista, user?.role]);

  async function iniciarSesion(e) {
    e.preventDefault();
    setCargando(true);
    setError("");
    setMensajeAuth("");

    try {
      const ruta = modoAuth === "login" ? "/auth/login" : "/auth/register";

      const datos = await api(ruta, {
        method: "POST",
        body: JSON.stringify(authForm),
      });

      guardarSesion(datos.user, datos.token);
      if (modoAuth === "register") {
        setRegistroDisponible(false);
        setModoAuth("login");
      }
      setAuthForm({
        name: "",
        email: "",
        password: "",
        setupCode: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  async function guardarProducto(e) {
    e.preventDefault();
    setCargando(true);
    setError("");

    try {
      await api(
        editando ? `/products/${editando}` : "/products",
        {
          method: editando ? "PUT" : "POST",
          body: JSON.stringify(form),
        },
        token,
      );

      setModal(false);
      setEditando(null);
      setForm(productoVacio);
      await cargarProductos();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  function nuevoProducto() {
    setForm({ ...productoVacio });
    setEditando(null);
    setError("");
    setModal(true);
  }

  function editarProducto(producto) {
    setForm({ ...producto });
    setEditando(producto.id);
    setError("");
    setModal(true);
  }

  async function eliminarProducto(producto) {
    if (!window.confirm(`¿Deseas eliminar ${producto.name}?`)) return;

    try {
      setError("");
      await api(`/products/${producto.id}`, { method: "DELETE" }, token);
      await cargarProductos();
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardarPerfil(e) {
    e.preventDefault();
    setErrorCuenta("");
    setMensajeCuenta("");
    setProcesandoCuenta(true);

    try {
      const datos = await api(
        "/users/me",
        {
          method: "PATCH",
          body: JSON.stringify({
            name: perfil.name.trim(),
          }),
        },
        token,
      );

      actualizarUsuario(datos.user || datos);
      setMensajeCuenta("Perfil actualizado correctamente.");
    } catch (err) {
      setErrorCuenta(err.message);
    } finally {
      setProcesandoCuenta(false);
    }
  }

  async function cambiarClave(e) {
    e.preventDefault();
    setErrorCuenta("");
    setMensajeCuenta("");

    if (claveForm.newPassword !== claveForm.confirmPassword) {
      setErrorCuenta("Las contraseñas no coinciden.");
      return;
    }

    setProcesandoCuenta(true);

    try {
      await api(
        "/auth/password",
        {
          method: "PUT",
          body: JSON.stringify({
            currentPassword: claveForm.currentPassword,
            newPassword: claveForm.newPassword,
          }),
        },
        token,
      );

      cerrarSesion("Contraseña actualizada. Inicia sesión nuevamente.");
    } catch (err) {
      setErrorCuenta(err.message);
    } finally {
      setProcesandoCuenta(false);
    }
  }

  const filtrados = productos.filter((p) =>
    `${p.name} ${p.sku} ${p.category}`
      .toLowerCase()
      .includes(busqueda.toLowerCase()),
  );

  const stockBajo = productos.filter(
    (p) => Number(p.stock) <= Number(p.minimumStock),
  ).length;

  const unidades = productos.reduce((total, p) => total + Number(p.stock), 0);
  const admin = user?.role === "admin";

  const dinero = (valor) =>
    new Intl.NumberFormat("es-SV", {
      style: "currency",
      currency: "USD",
    }).format(valor);

  if (!token) {
    return (
      <main className="auth-wrap">
        <section className="auth-side">
          <div className="brand">
            <span className="brand-icon">
              <Boxes size={26} />
            </span>
            StockControl
          </div>

          <div className="auth-copy">
            <span className="eyebrow">GESTIÓN MULTIPLATAFORMA</span>

            <h1>
              Tu inventario,
              <br />
              siempre bajo control.
            </h1>

            <p>
              Organiza productos, supervisa existencias y accede a tus registros
              desde la web o tu escritorio.
            </p>

            <div className="feature">
              <ShieldCheck size={21} />
              Inventario compartido y protegido por roles
            </div>

            <div className="feature">
              <Package size={21} />
              Productos y existencias en un solo lugar
            </div>
          </div>

          <p className="side-footer">
            Laboratorio 3 · Desarrollo de Aplicaciones Multiplataforma
          </p>
        </section>

        <section className="auth-panel">
          <div className="auth-box">
            <h2>
              {modoAuth === "login"
                ? "Bienvenido de nuevo"
                : "Crear una cuenta"}
            </h2>

            <p>
              {modoAuth === "login"
                ? "Ingresa las credenciales proporcionadas por tu administrador."
                : "Completa tus datos para registrarte."}
            </p>

            <form onSubmit={iniciarSesion}>
              {modoAuth === "register" && (
                <label>
                  Nombre completo
                  <input
                    required
                    minLength={2}
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        name: e.target.value,
                      })
                    }
                  />
                </label>
              )}

              <label>
                Correo electrónico
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      email: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Contraseña
                <input
                  type="password"
                  required
                  minLength={8}
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      password: e.target.value,
                    })
                  }
                />
              </label>

              {modoAuth === "register" && (
                <label>
                  Código de instalación (solo primer administrador en
                  producción)
                  <input
                    value={authForm.setupCode}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        setupCode: e.target.value,
                      })
                    }
                  />
                </label>
              )}

              {error && <div className="error">{error}</div>}

              {mensajeAuth && <div className="notice">{mensajeAuth}</div>}

              <button className="primary" disabled={cargando}>
                {cargando
                  ? "Procesando..."
                  : modoAuth === "login"
                    ? "Ingresar"
                    : "Registrarme"}
              </button>
            </form>

            {(registroDisponible || modoAuth === "register") && (
              <p className="auth-switch">
                {modoAuth === "login"
                  ? "¿Es la primera configuración?"
                  : "¿Ya tienes una cuenta?"}

                <button
                  type="button"
                  onClick={() => {
                    setModoAuth(modoAuth === "login" ? "register" : "login");
                    setError("");
                  }}
                >
                  {modoAuth === "login"
                    ? "Crear administrador"
                    : "Iniciar sesión"}
                </button>
              </p>
            )}

            {errorRegistro && (
              <div className="setup-status-error" role="alert">
                <span>{errorRegistro}</span>
                <button
                  type="button"
                  onClick={() => setReintentoRegistro((valor) => valor + 1)}
                >
                  Reintentar
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">
            <Boxes size={22} />
          </span>
          StockControl
        </div>

        <div className="menu-title">MENÚ PRINCIPAL</div>

        <nav>
          <button
            className={`nav-item ${vista === "inventory" ? "active" : ""}`}
            onClick={() => setVista("inventory")}
          >
            <LayoutDashboard size={19} />
            Inventario
          </button>

          <button
            className={`nav-item ${vista === "settings" ? "active" : ""}`}
            onClick={() => setVista("settings")}
          >
            <Settings size={19} />
            Configuración
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="user-info">
            <strong>{user?.name}</strong>
            <small>{user?.email}</small>
          </div>

          <button
            className="icon-button"
            title="Cerrar sesión"
            onClick={() => cerrarSesion()}
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <span>
            {vista === "inventory" ? "Panel de inventario" : "Configuración"}
          </span>

          <span className="status">● Sistema disponible</span>
        </header>

        <div className="content">
          {vista === "settings" ? (
            <SettingsPanel
              user={user}
              token={token}
              api={api}
              managedUsers={usuarios}
              refreshUsers={cargarUsuarios}
              usersError={errorUsuarios}
              profileForm={perfil}
              setProfileForm={setPerfil}
              passwordForm={claveForm}
              setPasswordForm={setClaveForm}
              submitProfile={guardarPerfil}
              submitPassword={cambiarClave}
              accountError={errorCuenta}
              accountStatus={mensajeCuenta}
              accountLoading={procesandoCuenta}
            />
          ) : (
            <>
              <div className="page-intro">
                <div>
                  <span className="eyebrow">PANEL DE CONTROL</span>

                  <h1>Gestión de productos</h1>
                  <p>
                    Consulta, registra y actualiza el inventario compartido del
                    sistema.
                  </p>
                  {!admin && (
                    <div className="permission-note">
                      <ShieldCheck size={15} />
                      Como Operador puedes registrar y actualizar productos;
                      solo un Administrador puede eliminarlos.
                    </div>
                  )}
                </div>

                <button className="primary" onClick={nuevoProducto}>
                  <Plus size={19} />
                  Nuevo producto
                </button>
              </div>

              <div className="stats">
                <div className="stat">
                  <span className="stat-icon blue">
                    <Package />
                  </span>
                  <span className="stat-label">Productos registrados</span>
                  <strong>{productos.length}</strong>
                </div>

                <div className="stat">
                  <span className="stat-icon green">
                    <Boxes />
                  </span>
                  <span className="stat-label">Unidades disponibles</span>
                  <strong>{unidades}</strong>
                </div>

                <div className="stat">
                  <span className="stat-icon orange">
                    <AlertTriangle />
                  </span>
                  <span className="stat-label">Stock bajo o agotado</span>
                  <strong>{stockBajo}</strong>
                </div>
              </div>

              <section className="table-card">
                <div className="table-head">
                  <div>
                    <h2>Listado de productos</h2>
                    <p>Información visible para todos los usuarios autorizados</p>
                  </div>

                  <div className="search">
                    <Search size={18} />
                    <input
                      placeholder="Buscar producto o SKU"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                    />
                  </div>
                </div>

                {error && <div className="error">{error}</div>}

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>PRODUCTO</th>
                        <th>CATEGORÍA</th>
                        <th>PRECIO</th>
                        <th>EXISTENCIAS</th>
                        <th>ESTADO</th>
                        <th>ACCIONES</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filtrados.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.name}</strong>
                            <small>{p.sku}</small>
                          </td>
                          <td>{p.category}</td>
                          <td>{dinero(p.price)}</td>
                          <td>{p.stock} unidades</td>
                          <td>
                            <span
                              className={`pill ${
                                p.stock <= p.minimumStock
                                  ? "warning"
                                  : "success"
                              }`}
                            >
                              {p.stock <= p.minimumStock
                                ? "Stock bajo"
                                : "Disponible"}
                            </span>
                          </td>
                          <td>
                            <div className="actions">
                              <button
                                title="Editar"
                                onClick={() => editarProducto(p)}
                              >
                                <Pencil size={17} />
                              </button>

                              {admin && (
                                <button
                                  className="danger-icon"
                                  title="Eliminar"
                                  onClick={() => eliminarProducto(p)}
                                >
                                  <Trash2 size={17} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filtrados.length === 0 && (
                    <div className="empty">
                      <Package size={35} />
                      <h3>No hay productos para mostrar</h3>
                      <p>Registra un producto o modifica la búsqueda.</p>
                    </div>
                  )}
                </div>
              </section>

              <footer className="footer">
                StockControl · Laboratorio 3 · Aplicación web y Electron
              </footer>
            </>
          )}
        </div>
      </main>

      {modal && (
        <div className="modal-overlay">
          <section className="modal">
            <header className="modal-head">
              <div>
                <h2>{editando ? "Editar producto" : "Registrar producto"}</h2>
              </div>

              <button className="icon-button" onClick={() => setModal(false)}>
                <X />
              </button>
            </header>

            <form onSubmit={guardarProducto}>
              <div className="form-grid">
                <label className="full">
                  Nombre del producto
                  <input
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        name: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Código SKU
                  <input
                    required
                    maxLength={40}
                    value={form.sku}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        sku: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Categoría
                  <input
                    required
                    maxLength={60}
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Precio (USD)
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        price: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Existencias
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        stock: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Stock mínimo
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={form.minimumStock}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        minimumStock: e.target.value,
                      })
                    }
                  />
                </label>

                <label className="full">
                  Descripción (opcional)
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.description}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        description: e.target.value,
                      })
                    }
                  />
                </label>
              </div>

              {error && <div className="error">{error}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setModal(false)}
                >
                  Cancelar
                </button>

                <button className="primary" disabled={cargando}>
                  {cargando ? "Guardando..." : "Guardar producto"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
