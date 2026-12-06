import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
const quickUsers = [
    { username: "admin", password: "123456", role: "Administrador" },
    { username: "vendedor1", password: "123456", role: "Colaborador" },
    { username: "almacen1", password: "123456", role: "Almacenero" }
];
export const LoginPage = () => {
    const navigate = useNavigate();
    const { login } = useContext(AuthContext);
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const handleLogin = async () => {
        try {
            await login(username, password);
            navigate("/");
        }
        catch (e) {
            setError(e.message || "Login failed");
        }
    };
    return (_jsxs("div", { className: "container mt-5", style: { maxWidth: "400px" }, children: [_jsx("h2", { children: "Login" }), error && _jsx("div", { className: "alert alert-danger", children: error }), _jsxs("div", { className: "mb-3", children: [_jsx("label", { htmlFor: "username", className: "form-label", children: "Usuario" }), _jsx("input", { type: "text", id: "username", value: username, onChange: e => setUsername(e.target.value), className: "form-control" })] }), _jsxs("div", { className: "mb-3", children: [_jsx("label", { htmlFor: "password", className: "form-label", children: "Contrase\u00F1a" }), _jsx("input", { type: "password", id: "password", value: password, onChange: e => setPassword(e.target.value), className: "form-control" })] }), _jsx("button", { onClick: handleLogin, className: "btn btn-primary w-100", children: "Iniciar Sesi\u00F3n" }), _jsx("button", { className: "btn btn-link mt-4 px-0", type: "button", "data-bs-toggle": "collapse", "data-bs-target": "#quickPanel", "aria-expanded": "false", "aria-controls": "quickPanel", children: _jsx("span", { className: "h5 mb-2", children: "Acceso R\u00E1pido de Prueba" }) }), _jsx("div", { className: "collapse", id: "quickPanel", children: quickUsers.map(u => (_jsx("button", { onClick: () => {
                        setUsername(u.username);
                        setPassword(u.password);
                    }, className: "btn btn-outline-secondary btn-sm m-1", children: u.role }, u.username))) })] }));
};
