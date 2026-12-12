import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useState } from "react";
import { fetchWithAuth, login as apiLogin, logout as apiLogout } from "../api";
export const AuthContext = createContext({
    token: null,
    role: null,
    username: null,
    name: null,
    mustChangePassword: false,
    login: async () => { },
    changePassword: async () => { },
    logout: () => { }
});
function readStoredSession() {
    const token = localStorage.getItem("token");
    if (!token)
        return { token: null, role: null, username: null, name: null, mustChangePassword: false };
    try {
        const encodedPayload = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
        if (!encodedPayload)
            throw new Error("Invalid token");
        const payload = JSON.parse(atob(encodedPayload));
        if (typeof payload.rol !== "string"
            || typeof payload.username !== "string"
            || (payload.exp && payload.exp * 1000 <= Date.now())) {
            throw new Error("Expired or invalid token");
        }
        return {
            token,
            role: payload.rol,
            username: payload.username,
            name: typeof payload.nombre === "string" ? payload.nombre : payload.username,
            mustChangePassword: payload.debeCambiarClave === true
        };
    }
    catch {
        localStorage.removeItem("token");
        return { token: null, role: null, username: null, name: null, mustChangePassword: false };
    }
}
export const AuthProvider = ({ children }) => {
    const [session, setSession] = useState(readStoredSession);
    const login = async (username, password) => {
        const data = await apiLogin(username, password);
        setSession({
            token: data.token,
            role: data.user.role,
            username: data.user.username,
            name: data.user.nombre,
            mustChangePassword: data.user.debeCambiarClave === true
        });
    };
    const changePassword = async (newPassword) => {
        const data = await fetchWithAuth("/auth/cambiar-clave", {
            method: "POST",
            body: JSON.stringify({ nuevaClave: newPassword })
        });
        localStorage.setItem("token", data.token);
        setSession({
            token: data.token,
            role: data.user.role,
            username: data.user.username,
            name: data.user.nombre,
            mustChangePassword: false
        });
    };
    const logout = () => {
        apiLogout();
        setSession({ token: null, role: null, username: null, name: null, mustChangePassword: false });
    };
    return (_jsx(AuthContext.Provider, { value: { ...session, login, changePassword, logout }, children: children }));
};
