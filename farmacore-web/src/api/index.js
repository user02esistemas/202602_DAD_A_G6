export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4010/api/v1";
export class ApiError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = "ApiError";
    }
}
export async function fetchWithAuth(endpoint, options = {}) {
    const token = localStorage.getItem("token");
    const headers = new Headers(options.headers);
    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    if (token)
        headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (!response.ok) {
        throw new ApiError(response.status, `API error: ${response.status} ${await response.text()}`);
    }
    if (response.status === 204)
        return undefined;
    return response.json();
}
export async function cajaEstaCerrada() {
    try {
        await fetchWithAuth("/caja/status");
        return false;
    }
    catch (error) {
        if (error instanceof ApiError && error.status === 404)
            return true;
        throw error;
    }
}
export async function login(username, password) {
    const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok)
        throw new Error(data.error ?? "Login failed");
    localStorage.setItem("token", data.token);
    return data;
}
export function logout() {
    localStorage.removeItem("token");
}
