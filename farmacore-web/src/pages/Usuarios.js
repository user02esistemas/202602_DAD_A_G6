import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
const roles = ["Administrador", "Colaborador", "Almacenero"];
export const UsuariosPage = () => {
    const [usuarios, setUsuarios] = useState([]);
    const [nombre, setNombre] = useState("");
    const [username, setUsername] = useState("");
    const [role, setRole] = useState("Colaborador");
    const [initialPassword, setInitialPassword] = useState("");
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [loading, setLoading] = useState(false);
    const refresh = useCallback(async () => {
        try {
            setUsuarios(await fetchWithAuth("/users"));
            setError(null);
        }
        catch (requestError) {
            setError(requestError.message);
        }
    }, []);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    const createUser = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            const created = await fetchWithAuth("/users", {
                method: "POST",
                body: JSON.stringify({ username, nombre, role, password: initialPassword })
            });
            setMessage(`Usuario ${created.username} creado. Debe cambiar su contraseña al iniciar sesión por primera vez.`);
            setNombre("");
            setUsername("");
            setRole("Colaborador");
            setInitialPassword("");
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Usuarios" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), message && _jsx("div", { className: "alert alert-success", role: "status", children: message }), _jsxs("form", { className: "card card-body gap-3 mb-4", onSubmit: (event) => void createUser(event), children: [_jsx("h3", { className: "h5", children: "Crear usuario" }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-6", children: [_jsx("label", { className: "form-label", htmlFor: "user-name", children: "Nombre completo" }), _jsx("input", { id: "user-name", className: "form-control", autoComplete: "name", value: nombre, onChange: (event) => setNombre(event.target.value), required: true, minLength: 1, maxLength: 200 })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { className: "form-label", htmlFor: "username", children: "Usuario" }), _jsx("input", { id: "username", className: "form-control", autoComplete: "username", value: username, onChange: (event) => setUsername(event.target.value), required: true, minLength: 3, maxLength: 100 })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { className: "form-label", htmlFor: "user-role", children: "Rol" }), _jsx("select", { id: "user-role", className: "form-select", value: role, onChange: (event) => setRole(event.target.value), required: true, children: roles.map((item) => _jsx("option", { value: item, children: item }, item)) })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { className: "form-label", htmlFor: "initial-password", children: "Contrase\u00F1a temporal" }), _jsx("input", { id: "initial-password", className: "form-control", type: "password", autoComplete: "new-password", value: initialPassword, onChange: (event) => setInitialPassword(event.target.value), required: true, minLength: 12, maxLength: 200 }), _jsx("div", { className: "form-text", children: "El usuario tendr\u00E1 que crear otra contrase\u00F1a en su primer ingreso." })] })] }), _jsx("button", { className: "btn btn-primary align-self-start", type: "submit", disabled: loading, children: loading ? "Creando..." : "Crear usuario" })] }), _jsx("h3", { className: "h5", children: "Usuarios registrados" }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-striped align-middle", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Nombre" }), _jsx("th", { children: "Usuario" }), _jsx("th", { children: "Rol" }), _jsx("th", { children: "Estado de contrase\u00F1a" })] }) }), _jsxs("tbody", { children: [usuarios.map(u => (_jsxs("tr", { children: [_jsx("td", { children: u.nombre }), _jsx("td", { children: u.username }), _jsx("td", { children: u.role }), _jsx("td", { children: u.debeCambiarClave ? "Cambio pendiente" : "Actualizada" })] }, u.id))), usuarios.length === 0 && _jsx("tr", { children: _jsx("td", { colSpan: 4, className: "text-center text-body-secondary", children: "No hay usuarios registrados." }) })] })] }) })] }));
};
