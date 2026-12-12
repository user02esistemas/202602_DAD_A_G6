import { Link, NavLink, useNavigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { cajaEstaCerrada } from "../api";

export const Navbar: React.FC = () => {
  const { logout, role, username, name } = useContext(AuthContext);
  const navigate = useNavigate();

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
      if (window.confirm("Hay una caja abierta. Debes cerrarla antes de cambiar de usuario o cerrar sesión. ¿Ir a Caja ahora?")) {
        navigate("/caja");
      }
    } catch (error) {
      window.alert(`No se pudo verificar el estado de la caja. La sesión sigue activa. ${(error as Error).message}`);
    }
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary">
      <div className="container-fluid">
        <Link className="navbar-brand" to="/">
          FarmáCore
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarNav"
          aria-controls="navbarNav"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            {role === "Administrador" && <li className="nav-item">
              <NavLink to="/usuarios" className="nav-link">Usuarios</NavLink>
            </li>}
            {(role === "Administrador" || role === "Colaborador") && <li className="nav-item">
              <NavLink to="/caja" className="nav-link">Caja</NavLink>
            </li>}
            {(role === "Administrador" || role === "Colaborador") && <li className="nav-item">
              <NavLink to="/ventas" className="nav-link">Ventas</NavLink>
            </li>}
            {(role === "Administrador" || role === "Almacenero") && <li className="nav-item">
              <NavLink to="/inventario" className="nav-link">Inventario</NavLink>
            </li>}
            {(role === "Administrador" || role === "Almacenero" || role === "Colaborador") && <li className="nav-item">
              <NavLink to="/compras" className="nav-link">Compras</NavLink>
            </li>}
            {role === "Administrador" && <li className="nav-item">
              <NavLink to="/reportes" className="nav-link">Reportes</NavLink>
            </li>}
          </ul>
          <span className="navbar-text text-light me-3">
            {name ?? username ?? "Usuario"} <small className="opacity-75">({username ?? role})</small>
          </span>
          <button onClick={() => void handleLogout()} className="btn btn-outline-light" type="button">
            Cerrar sesión
          </button>
        </div>
      </div>
    </nav>
  );
};
