import { useEffect, useRef, useState } from "react";
import {
  Users,
  UserRound,
  Plus,
  Pencil,
  KeyRound,
  Save,
  X,
  ShieldCheck,
  Trash2,
  AlertTriangle,
} from "lucide-react";

const vacio = {
  name: "",
  email: "",
  password: "",
  role: "operator",
};

export default function SettingsPanel({
  user,
  token,
  api,
  managedUsers,
  refreshUsers,
  usersError,
  profileForm,
  setProfileForm,
  passwordForm,
  setPasswordForm,
  submitProfile,
  submitPassword,
  accountError,
  accountStatus,
  accountLoading,
}) {
  const [pestana, setPestana] = useState("users");
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [mostrar, setMostrar] = useState(false);
  const [restablecer, setRestablecer] = useState(null);
  const [eliminar, setEliminar] = useState(null);
  const [claveNueva, setClaveNueva] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const modalEliminarRef = useRef(null);
  const cancelarEliminarRef = useRef(null);
  const disparadorEliminarRef = useRef(null);
  const guardandoRef = useRef(false);

  const admin = user?.role === "admin";
  const verUsuarios = admin && pestana === "users";

  useEffect(() => {
    guardandoRef.current = guardando;
  }, [guardando]);

  useEffect(() => {
    if (!eliminar) return undefined;

    cancelarEliminarRef.current?.focus();

    function manejarTeclado(evento) {
      if (evento.key === "Escape" && !guardandoRef.current) {
        evento.preventDefault();
        cerrarEliminar();
        return;
      }

      if (evento.key !== "Tab") return;

      const enfocables = [
        ...(modalEliminarRef.current?.querySelectorAll(
          "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
        ) || []),
      ];

      if (enfocables.length === 0) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }

    document.addEventListener("keydown", manejarTeclado);
    return () => document.removeEventListener("keydown", manejarTeclado);
  }, [eliminar]);

  function cerrarEliminar() {
    if (guardandoRef.current) return;

    setEliminar(null);
    setError("");
    requestAnimationFrame(() => disparadorEliminarRef.current?.focus());
  }

  function nuevoUsuario() {
    setEditando(null);
    setForm({ ...vacio });
    setError("");
    setMensaje("");
    setMostrar(true);
  }

  function editarUsuario(usuario) {
    setEditando(usuario);
    setForm({
      name: usuario.name,
      email: usuario.email,
      password: "",
      role: usuario.role,
      active: usuario.active,
    });
    setError("");
    setMostrar(true);
  }

  async function guardarUsuario(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");

    try {
      if (editando) {
        await api(
          `/admin/users/${editando.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: form.name,
              role: form.role,
              active: form.active,
            }),
          },
          token,
        );
        setMensaje("Usuario actualizado correctamente.");
      } else {
        await api(
          "/admin/users",
          {
            method: "POST",
            body: JSON.stringify(form),
          },
          token,
        );
        setMensaje("Usuario creado correctamente.");
      }

      setMostrar(false);
      await refreshUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(usuario) {
    if (usuario.id === user.id) return;

    const accion = usuario.active ? "desactivar" : "activar";

    if (!window.confirm(`¿Deseas ${accion} a ${usuario.name}?`)) return;

    setError("");
    setMensaje("");

    try {
      await api(
        `/admin/users/${usuario.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: usuario.name,
            role: usuario.role,
            active: !usuario.active,
          }),
        },
        token,
      );
      await refreshUsers();
      setMensaje("Estado actualizado correctamente.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardarClave(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");

    try {
      await api(
        `/admin/users/${restablecer.id}/password`,
        {
          method: "PUT",
          body: JSON.stringify({
            password: claveNueva,
          }),
        },
        token,
      );

      setRestablecer(null);
      setClaveNueva("");
      setMensaje("Contraseña restablecida correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarUsuario() {
    if (!eliminar || eliminar.id === user.id) return;

    guardandoRef.current = true;
    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      await api(
        `/admin/users/${eliminar.id}`,
        { method: "DELETE" },
        token,
      );
      disparadorEliminarRef.current = null;
      setEliminar(null);
      const recargado = await refreshUsers();
      setMensaje(
        recargado
          ? "Usuario eliminado correctamente."
          : "Usuario eliminado. No se pudo actualizar la lista; vuelve a intentarlo.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  }

  return (
    <div className="settings-page">
      <div className="page-intro">
        <div>
          <span className="eyebrow">CONFIGURACIÓN</span>
          <h1>Administración del sistema</h1>
          <p>Gestiona usuarios y actualiza la información de tu cuenta.</p>
        </div>
      </div>

      <div className="settings-tabs">
        {admin && (
          <button
            type="button"
            className={verUsuarios ? "selected" : ""}
            onClick={() => setPestana("users")}
          >
            <Users size={18} />
            Usuarios
          </button>
        )}

        <button
          type="button"
          className={!verUsuarios ? "selected" : ""}
          onClick={() => setPestana("account")}
        >
          <UserRound size={18} />
          Mi cuenta
        </button>
      </div>

      {verUsuarios ? (
        <>
          <div className="settings-summary">
            <div>
              <Users size={23} />
              <strong>{managedUsers.length} usuarios registrados</strong>
            </div>

            <button className="primary" onClick={nuevoUsuario}>
              <Plus size={17} />
              Nuevo usuario
            </button>
          </div>

          {(error || usersError) && (
            <div className="error">{error || usersError}</div>
          )}

          {mensaje && <div className="notice">{mensaje}</div>}

          <section className="table-card">
            <div className="table-head">
              <div>
                <h2>Usuarios del sistema</h2>
                <p>Administración de cuentas y permisos</p>
              </div>
            </div>

            <div className="table-scroll">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>USUARIO</th>
                    <th>ROL</th>
                    <th>ESTADO</th>
                    <th>ACCIONES</th>
                  </tr>
                </thead>

                <tbody>
                  {managedUsers.map((usuario) => (
                    <tr key={usuario.id}>
                      <td>
                        <strong>
                          {usuario.name}
                          {usuario.id === user.id ? " (tú)" : ""}
                        </strong>
                        <small>{usuario.email}</small>
                      </td>

                      <td>
                        <span className="role-chip">
                          {usuario.role === "admin" && (
                            <ShieldCheck size={14} />
                          )}
                          {usuario.role === "admin"
                            ? "Administrador"
                            : "Operador"}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`pill ${
                            usuario.active ? "success" : "warning"
                          }`}
                        >
                          {usuario.active ? "Activo" : "Inactivo"}
                        </span>
                      </td>

                      <td>
                        <div className="user-actions">
                          <button
                            className="secondary"
                            onClick={() => editarUsuario(usuario)}
                          >
                            <Pencil size={15} />
                            Editar
                          </button>

                          <button
                            className="secondary"
                            onClick={() => {
                              setRestablecer(usuario);
                              setClaveNueva("");
                              setError("");
                            }}
                          >
                            <KeyRound size={15} />
                            Clave
                          </button>

                          <button
                            className="secondary"
                            disabled={usuario.id === user.id}
                            onClick={() => cambiarEstado(usuario)}
                          >
                            {usuario.active ? "Desactivar" : "Activar"}
                          </button>

                          {usuario.role !== "admin" && (
                            <button
                              type="button"
                              className="secondary danger-action"
                              title={`Eliminar a ${usuario.name}`}
                              onClick={(evento) => {
                                disparadorEliminarRef.current =
                                  evento.currentTarget;
                                setEliminar(usuario);
                                setError("");
                                setMensaje("");
                              }}
                            >
                              <Trash2 size={15} />
                              Eliminar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {managedUsers.length === 0 && (
                <p className="settings-empty">No hay usuarios registrados.</p>
              )}
            </div>
          </section>
        </>
      ) : (
        <div className="account-grid">
          <section className="settings-card">
            <h2>Datos personales</h2>
            <p>Actualiza el nombre de tu cuenta.</p>

            <form onSubmit={submitProfile}>
              <label>
                Nombre completo
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({
                      name: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Correo electrónico
                <input disabled value={user?.email || ""} />
              </label>

              <p className="helper">
                Rol: {admin ? "Administrador" : "Operador"}
              </p>

              <button className="primary" disabled={accountLoading}>
                <Save size={17} />
                Guardar perfil
              </button>
            </form>
          </section>

          <section className="settings-card">
            <h2>Cambiar contraseña</h2>
            <p>Usa una contraseña de al menos 8 caracteres.</p>

            <form onSubmit={submitPassword}>
              <label>
                Contraseña actual
                <input
                  required
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      currentPassword: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Nueva contraseña
                <input
                  required
                  type="password"
                  minLength={8}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      newPassword: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Confirmar nueva contraseña
                <input
                  required
                  type="password"
                  minLength={8}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirmPassword: e.target.value,
                    })
                  }
                />
              </label>

              <button className="primary" disabled={accountLoading}>
                <KeyRound size={17} />
                Actualizar contraseña
              </button>
            </form>
          </section>

          {(accountError || accountStatus) && (
            <div className={accountError ? "error" : "notice"}>
              {accountError || accountStatus}
            </div>
          )}
        </div>
      )}

      {mostrar && (
        <div className="modal-overlay">
          <section className="modal" role="dialog" aria-modal="true">
            <header className="modal-head">
              <div>
                <h2>{editando ? "Editar usuario" : "Nuevo usuario"}</h2>
              </div>

              <button className="icon-button" onClick={() => setMostrar(false)}>
                <X />
              </button>
            </header>

            <form onSubmit={guardarUsuario}>
              <div className="form-grid">
                <label className="full">
                  Nombre completo
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={form.name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        name: e.target.value,
                      })
                    }
                  />
                </label>

                <label className="full">
                  Correo electrónico
                  <input
                    type="email"
                    required
                    disabled={!!editando}
                    value={form.email}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        email: e.target.value,
                      })
                    }
                  />
                </label>

                {!editando && (
                  <label className="full">
                    Contraseña inicial
                    <input
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={form.password}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          password: e.target.value,
                        })
                      }
                    />
                  </label>
                )}

                <label className="full">
                  Rol
                  <select
                    value={form.role}
                    disabled={editando?.id === user.id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        role: e.target.value,
                      })
                    }
                  >
                    <option value="operator">Operador</option>
                    <option value="admin">Administrador</option>
                  </select>
                </label>

                {editando && (
                  <label className="check-field">
                    <input
                      type="checkbox"
                      checked={form.active}
                      disabled={editando.id === user.id}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          active: e.target.checked,
                        })
                      }
                    />
                    Cuenta activa
                  </label>
                )}
              </div>

              {error && <div className="error">{error}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setMostrar(false)}
                >
                  Cancelar
                </button>

                <button className="primary" disabled={guardando}>
                  <Save size={17} />
                  {guardando ? "Guardando..." : "Guardar usuario"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {restablecer && (
        <div className="modal-overlay">
          <section className="modal" role="dialog" aria-modal="true">
            <header className="modal-head">
              <div>
                <h2>Restablecer contraseña</h2>
                <p>{restablecer.name}</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setRestablecer(null)}
              >
                <X />
              </button>
            </header>

            <form onSubmit={guardarClave}>
              <label>
                Contraseña nueva
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={claveNueva}
                  onChange={(e) => setClaveNueva(e.target.value)}
                />
              </label>

              {error && <div className="error">{error}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setRestablecer(null)}
                >
                  Cancelar
                </button>

                <button className="primary" disabled={guardando}>
                  Guardar contraseña
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {eliminar && (
        <div className="modal-overlay">
          <section
            className="modal delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            ref={modalEliminarRef}
          >
            <header className="modal-head">
              <div className="delete-heading">
                <span className="delete-warning-icon">
                  <AlertTriangle size={21} />
                </span>
                <div>
                  <h2 id="delete-user-title">Eliminar usuario</h2>
                  <p>Esta acción es permanente y no se puede deshacer.</p>
                </div>
              </div>

              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar"
                disabled={guardando}
                onClick={cerrarEliminar}
              >
                <X />
              </button>
            </header>

            <div className="delete-user-summary">
              <strong>{eliminar.name}</strong>
              <span>{eliminar.email}</span>
              <p>
                Se eliminará su acceso al sistema. Los productos del inventario
                compartido se conservarán.
              </p>
            </div>

            {error && <div className="error">{error}</div>}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                disabled={guardando}
                ref={cancelarEliminarRef}
                onClick={cerrarEliminar}
              >
                Cancelar
              </button>

              <button
                type="button"
                className="danger-button"
                disabled={guardando}
                onClick={eliminarUsuario}
              >
                <Trash2 size={17} />
                {guardando ? "Eliminando..." : "Eliminar definitivamente"}
              </button>
            </div>
          </section>
        </div>
      )}

      <footer className="footer">
        StockControl · Laboratorio 3 · Aplicación web y Electron
      </footer>
    </div>
  );
}
