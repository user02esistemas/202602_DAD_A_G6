import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { cajaEstaCerrada } from "../api";
export const ChangePasswordPage = () => {
    const { changePassword, logout, username, role } = useContext(AuthContext);
    const navigate = useNavigate();
    const [newPassword, setNewPassword] = useState("");
    const [confirmation, setConfirmation] = useState("");
    const [error, setError] = useState(null);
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
        }
        catch (requestError) {
            setError(`No se pudo verificar el estado de la caja. La sesión sigue activa. ${requestError.message}`);
        }
    };
    const submit = async (event) => {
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsx("main", { className: "container mt-5", style: { maxWidth: 480 }, children: _jsxs("section", { className: "card card-body", children: [_jsx("h1", { className: "h3", children: "Crea tu nueva contrase\u00F1a" }), _jsxs("p", { children: ["Hola ", username, ". Por seguridad, debes reemplazar la contrase\u00F1a temporal antes de usar FarmaCore."] }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), _jsxs("form", { className: "d-grid gap-3", onSubmit: (event) => void submit(event), children: [_jsxs("div", { children: [_jsx("label", { className: "form-label", htmlFor: "new-password", children: "Nueva contrase\u00F1a" }), _jsx("input", { id: "new-password", className: "form-control", type: "password", autoComplete: "new-password", minLength: 12, maxLength: 200, value: newPassword, onChange: (event) => setNewPassword(event.target.value), required: true }), _jsx("div", { className: "form-text", children: "Usa al menos 12 caracteres." })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", htmlFor: "confirm-password", children: "Confirma la nueva contrase\u00F1a" }), _jsx("input", { id: "confirm-password", className: "form-control", type: "password", autoComplete: "new-password", minLength: 12, maxLength: 200, value: confirmation, onChange: (event) => setConfirmation(event.target.value), required: true })] }), _jsx("button", { className: "btn btn-primary", type: "submit", disabled: loading, children: loading ? "Actualizando..." : "Guardar contraseña" }), _jsx("button", { className: "btn btn-link", type: "button", onClick: () => void handleLogout(), children: "Cerrar sesi\u00F3n" })] })] }) }));
};
