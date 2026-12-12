import React, { createContext, useState, ReactNode } from "react";
import { fetchWithAuth, login as apiLogin, logout as apiLogout } from "../api";

interface AuthContextProps {
  token: string | null;
  role: string | null;
  username: string | null;
  name: string | null;
  mustChangePassword: boolean;
  login: (username: string, password: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextProps>(
  {
    token: null,
    role: null,
    username: null,
    name: null,
    mustChangePassword: false,
    login: async () => {},
    changePassword: async () => {},
    logout: () => {}
  }
);

function readStoredSession(): {
  token: string | null;
  role: string | null;
  username: string | null;
  name: string | null;
  mustChangePassword: boolean;
} {
  const token = localStorage.getItem("token");
  if (!token) return { token: null, role: null, username: null, name: null, mustChangePassword: false };
  try {
    const encodedPayload = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
    if (!encodedPayload) throw new Error("Invalid token");
    const payload = JSON.parse(atob(encodedPayload));
    if (
      typeof payload.rol !== "string"
      || typeof payload.username !== "string"
      || (payload.exp && payload.exp * 1000 <= Date.now())
    ) {
      throw new Error("Expired or invalid token");
    }
    return {
      token,
      role: payload.rol,
      username: payload.username,
      name: typeof payload.nombre === "string" ? payload.nombre : payload.username,
      mustChangePassword: payload.debeCambiarClave === true
    };
  } catch {
    localStorage.removeItem("token");
    return { token: null, role: null, username: null, name: null, mustChangePassword: false };
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session, setSession] = useState(readStoredSession);

  const login = async (username: string, password: string) => {
    const data = await apiLogin(username, password);
    setSession({
      token: data.token,
      role: data.user.role,
      username: data.user.username,
      name: data.user.nombre,
      mustChangePassword: data.user.debeCambiarClave === true
    });
  };

  const changePassword = async (newPassword: string) => {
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

  return (
    <AuthContext.Provider value={{ ...session, login, changePassword, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
