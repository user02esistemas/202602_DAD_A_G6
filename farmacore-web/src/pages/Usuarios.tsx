import { FormEvent, useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../api";

interface User {
  id: number;
  username: string;
  nombre: string;
  role: string;
  debeCambiarClave: boolean;
}

const roles = ["Administrador", "Colaborador", "Almacenero"];

export const UsuariosPage: React.FC = () => {
  const [usuarios, setUsuarios] = useState<User[]>([]);
  const [nombre, setNombre] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("Colaborador");
  const [initialPassword, setInitialPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUsuarios(await fetchWithAuth("/users"));
      setError(null);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const created = await fetchWithAuth("/users", {
        method: "POST",
        body: JSON.stringify({ username, nombre, role, password: initialPassword })
      });
      setMessage(`Usuario ${created.username} creado. Debe cambiar su contraseña al iniciar sesión por primera vez.`);
      setNombre("");
      setUsername("");
      setRole("Colaborador");
      setInitialPassword("");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2>Usuarios</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      <form className="card card-body gap-3 mb-4" onSubmit={(event) => void createUser(event)}>
        <h3 className="h5">Crear usuario</h3>
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label" htmlFor="user-name">Nombre completo</label>
            <input id="user-name" className="form-control" autoComplete="name" value={nombre} onChange={(event) => setNombre(event.target.value)} required minLength={1} maxLength={200} />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="username">Usuario</label>
            <input id="username" className="form-control" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={100} />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="user-role">Rol</label>
            <select id="user-role" className="form-select" value={role} onChange={(event) => setRole(event.target.value)} required>
              {roles.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="initial-password">Contraseña temporal</label>
            <input
              id="initial-password"
              className="form-control"
              type="password"
              autoComplete="new-password"
              value={initialPassword}
              onChange={(event) => setInitialPassword(event.target.value)}
              required
              minLength={12}
              maxLength={200}
            />
            <div className="form-text">El usuario tendrá que crear otra contraseña en su primer ingreso.</div>
          </div>
        </div>
        <button className="btn btn-primary align-self-start" type="submit" disabled={loading}>
          {loading ? "Creando..." : "Crear usuario"}
        </button>
      </form>

      <h3 className="h5">Usuarios registrados</h3>
      <div className="table-responsive">
        <table className="table table-striped align-middle">
          <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado de contraseña</th></tr></thead>
          <tbody>
        {usuarios.map(u => (
          <tr key={u.id}>
            <td>{u.nombre}</td>
            <td>{u.username}</td>
            <td>{u.role}</td>
            <td>{u.debeCambiarClave ? "Cambio pendiente" : "Actualizada"}</td>
          </tr>
        ))}
            {usuarios.length === 0 && <tr><td colSpan={4} className="text-center text-body-secondary">No hay usuarios registrados.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
