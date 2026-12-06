import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const quickUsers = [
  { username: "admin", password: "123456", role: "Administrador" },
  { username: "vendedor1", password: "123456", role: "Colaborador" },
  { username: "almacen1", password: "123456", role: "Almacenero" }
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    try {
      await login(username, password);
      navigate("/");
    } catch (e) {
      setError((e as Error).message || "Login failed");
    }
  };

  return (
    <div className="container mt-5" style={{ maxWidth: "400px" }}>
      <h2>Login</h2>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="mb-3">
        <label htmlFor="username" className="form-label">
          Usuario
        </label>
        <input
          type="text"
          id="username"
          value={username}
          onChange={e => setUsername(e.target.value)}
          className="form-control"
        />
      </div>
      <div className="mb-3">
        <label htmlFor="password" className="form-label">
          Contraseña
        </label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="form-control"
        />
      </div>
      <button onClick={handleLogin} className="btn btn-primary w-100">
        Iniciar Sesión
      </button>

      {/* Quick access panel */}
      <button className="btn btn-link mt-4 px-0" type="button" data-bs-toggle="collapse" data-bs-target="#quickPanel" aria-expanded="false" aria-controls="quickPanel">
        <span className="h5 mb-2">Acceso Rápido de Prueba</span>
      </button>
      <div className="collapse" id="quickPanel">
        {quickUsers.map(u => (
          <button
            key={u.username}
            onClick={() => {
              setUsername(u.username);
              setPassword(u.password);
            }}
            className="btn btn-outline-secondary btn-sm m-1"
          >
            {u.role}
          </button>
        ))}
      </div>
    </div>
  );
};
