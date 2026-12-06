import { useEffect, useState } from "react";
import { fetchWithAuth } from "../api";

export const UsuariosPage: React.FC = () => {
  const [usuarios, setUsuarios] = useState<Array<{ id: number; username: string; role: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWithAuth("/users")
      .then(setUsuarios)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="container mt-5">
      <h2>Usuarios</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <ul>
        {usuarios.map(u => (
          <li key={u.id}>
            {u.username} - {u.role}
          </li>
        ))}
      </ul>
    </div>
  );
};
