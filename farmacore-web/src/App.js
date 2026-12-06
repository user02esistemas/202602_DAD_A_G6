import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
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
const App = () => {
    return (_jsx(AuthProvider, { children: _jsx(BrowserRouter, { children: _jsxs(Routes, { children: [_jsx(Route, { path: "/login", element: _jsx(LoginPage, {}) }), _jsx(Route, { path: "/*", element: _jsx(RequireAuth, { children: _jsx(Layout, {}) }) })] }) }) }));
};
// Layout with navbar and nested routes
const Layout = () => {
    const { role } = React.useContext(AuthContext);
    return (_jsxs("div", { children: [_jsx(Navbar, {}), _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(DashboardPage, {}) }), _jsx(Route, { path: "/usuarios", element: role === "Administrador" ? _jsx(UsuariosPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/caja", element: _jsx(CajaPage, {}) }), _jsx(Route, { path: "/ventas", element: _jsx(VentasPage, {}) }), _jsx(Route, { path: "/inventario", element: role === "Administrador" || role === "Almacenero" ? _jsx(InventarioPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/compras", element: role === "Administrador" || role === "Almacenero" ? _jsx(ComprasPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "/reportes", element: role === "Administrador" ? _jsx(ReportesPage, {}) : _jsx(Navigate, { to: "/", replace: true }) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] })] }));
};
// HOC for protected routes
const RequireAuth = ({ children }) => {
    const { token } = React.useContext(AuthContext);
    return token ? _jsx(_Fragment, { children: children }) : _jsx(Navigate, { to: "/login" });
};
export default App;
