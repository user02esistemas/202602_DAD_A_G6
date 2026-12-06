import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
export const UsuariosPage = () => {
    const [usuarios, setUsuarios] = useState([]);
    const [error, setError] = useState(null);
    useEffect(() => {
        fetchWithAuth("/users")
            .then(setUsuarios)
            .catch((e) => setError(e.message));
    }, []);
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Usuarios" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), _jsx("ul", { children: usuarios.map(u => (_jsxs("li", { children: [u.username, " - ", u.role] }, u.id))) })] }));
};
