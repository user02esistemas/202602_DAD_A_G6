import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, AuthContext } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
// Pages
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";
import { UsuariosPage } from "./pages/Usuarios";
import { CajaPage } from "./pages/Caja";
import { VentasPage } from "./pages/Ventas";
import { InventarioPage } from "./pages/Inventario";
import { ComprasPage } from "./pages/Compras";
import { ReportesPage } from "./pages/Reportes";
import { ChangePasswordPage } from "./pages/ChangePassword";
const App = () => {
    return (_jsx(AuthProvider, { children: _jsx(BrowserRouter, { children: _jsxs(Routes, { children: [_jsx(Route, { path: "/login", element: _jsx(LoginPage, {}) }), _jsx(Route, { path: "/cambiar-clave", element: _jsx(RequirePasswordChange, { children: _jsx(ChangePasswordPage, {}) }) }), _jsx(Route, { path: "/*", element: _jsx(RequireAuth, { children: _jsx(Layout, {}) }) })] }) }) }));
};
// Layout with navbar and nested routes
const Layout = () => {
    const { role } = React.useContext(AuthContext);
    return (_jsxs("div", { children: [_jsx(Navbar, {}), _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(DashboardPage, {}) }), _jsx(Route, { path: "/usuarios", element: role === "Administrador" ? _jsx(UsuariosPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/caja", element: role === "Administrador" || role === "Colaborador" ? _jsx(CajaPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/ventas", element: role === "Administrador" || role === "Colaborador" ? _jsx(VentasPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/inventario", element: role === "Administrador" || role === "Almacenero" ? _jsx(InventarioPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/compras", element: role === "Administrador" || role === "Almacenero" || role === "Colaborador" ? _jsx(ComprasPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/reportes", element: role === "Administrador" ? _jsx(ReportesPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] })] }));
};
// HOC for protected routes
const RequireAuth = ({ children }) => {
    const { token, mustChangePassword } = React.useContext(AuthContext);
    const location = useLocation();
    if (!token)
        return _jsx(Navigate, { to: "/login", replace: true });
    if (mustChangePassword && location.pathname !== "/cambiar-clave") {
        return _jsx(Navigate, { to: "/cambiar-clave", replace: true });
    }
    return _jsx(_Fragment, { children: children });
};
const RequirePasswordChange = ({ children }) => {
    const { token, mustChangePassword } = React.useContext(AuthContext);
    if (!token)
        return _jsx(Navigate, { to: "/login", replace: true });
    return mustChangePassword ? _jsx(_Fragment, { children: children }) : _jsx(Navigate, { to: "/", replace: true });
};
export default App;
