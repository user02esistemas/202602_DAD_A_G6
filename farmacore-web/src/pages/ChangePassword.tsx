import { FormEvent, useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { cajaEstaCerrada } from "../api";

export const ChangePasswordPage: React.FC = () => {
  const { changePassword, logout, username, role } = useContext(AuthContext);
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (role !== "Administrador" && role !== "Colaborador") {
      logout();
      return;
    }
    try {
      if (await cajaEstaCerrada()) {
        logout();
        return;
      }
      setError("Hay una caja abierta. Cambia tu contraseña, ciérrala y luego podrás cerrar sesión.");
    } catch (requestError) {
      setError(`No se pudo verificar el estado de la caja. La sesión sigue activa. ${(requestError as Error).message}`);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 12) {
      setError("La nueva contraseña debe tener al menos 12 caracteres.");
      return;
    }
    if (newPassword !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      await changePassword(newPassword);
      navigate("/", { replace: true });
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container mt-5" style={{ maxWidth: 480 }}>
      <section className="card card-body">
        <h1 className="h3">Crea tu nueva contraseña</h1>
        <p>Hola {username}. Por seguridad, debes reemplazar la contraseña temporal antes de usar FarmaCore.</p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form className="d-grid gap-3" onSubmit={(event) => void submit(event)}>
          <div>
            <label className="form-label" htmlFor="new-password">Nueva contraseña</label>
            <input
              id="new-password"
              className="form-control"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={200}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            <div className="form-text">Usa al menos 12 caracteres.</div>
          </div>
          <div>
            <label className="form-label" htmlFor="confirm-password">Confirma la nueva contraseña</label>
            <input
              id="confirm-password"
              className="form-control"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={200}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Actualizando..." : "Guardar contraseña"}
          </button>
          <button className="btn btn-link" type="button" onClick={() => void handleLogout()}>Cerrar sesión</button>
        </form>
      </section>
    </main>
  );
};
