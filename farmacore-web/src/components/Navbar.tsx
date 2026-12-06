import { Link, NavLink } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

export const Navbar: React.FC = () => {
  const { logout, role } = useContext(AuthContext);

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
            <li className="nav-item">
              <NavLink to="/caja" className="nav-link">Caja</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/ventas" className="nav-link">Ventas</NavLink>
            </li>
            {(role === "Administrador" || role === "Almacenero") && <li className="nav-item">
              <NavLink to="/inventario" className="nav-link">Inventario</NavLink>
            </li>}
            {(role === "Administrador" || role === "Almacenero") && <li className="nav-item">
              <NavLink to="/compras" className="nav-link">Compras</NavLink>
            </li>}
            {role === "Administrador" && <li className="nav-item">
              <NavLink to="/reportes" className="nav-link">Reportes</NavLink>
            </li>}
          </ul>
          <button onClick={logout} className="btn btn-outline-light" type="button">
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
};
