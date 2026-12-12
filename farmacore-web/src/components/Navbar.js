import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { cajaEstaCerrada } from "../api";
export const Navbar = () => {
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
        }
        catch (error) {
            window.alert(`No se pudo verificar el estado de la caja. La sesión sigue activa. ${error.message}`);
        }
    };
    return (_jsx("nav", { className: "navbar navbar-expand-lg navbar-dark bg-primary", children: _jsxs("div", { className: "container-fluid", children: [_jsx(Link, { className: "navbar-brand", to: "/", children: "Farm\u00E1Core" }), _jsx("button", { className: "navbar-toggler", type: "button", "data-bs-toggle": "collapse", "data-bs-target": "#navbarNav", "aria-controls": "navbarNav", "aria-expanded": "false", "aria-label": "Toggle navigation", children: _jsx("span", { className: "navbar-toggler-icon" }) }), _jsxs("div", { className: "collapse navbar-collapse", id: "navbarNav", children: [_jsxs("ul", { className: "navbar-nav me-auto mb-2 mb-lg-0", children: [role === "Administrador" && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/usuarios", className: "nav-link", children: "Usuarios" }) }), (role === "Administrador" || role === "Colaborador") && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/caja", className: "nav-link", children: "Caja" }) }), (role === "Administrador" || role === "Colaborador") && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/ventas", className: "nav-link", children: "Ventas" }) }), (role === "Administrador" || role === "Almacenero") && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/inventario", className: "nav-link", children: "Inventario" }) }), (role === "Administrador" || role === "Almacenero" || role === "Colaborador") && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/compras", className: "nav-link", children: "Compras" }) }), role === "Administrador" && _jsx("li", { className: "nav-item", children: _jsx(NavLink, { to: "/reportes", className: "nav-link", children: "Reportes" }) })] }), _jsxs("span", { className: "navbar-text text-light me-3", children: [name ?? username ?? "Usuario", " ", _jsxs("small", { className: "opacity-75", children: ["(", username ?? role, ")"] })] }), _jsx("button", { onClick: () => void handleLogout(), className: "btn btn-outline-light", type: "button", children: "Cerrar sesi\u00F3n" })] })] }) }));
};
