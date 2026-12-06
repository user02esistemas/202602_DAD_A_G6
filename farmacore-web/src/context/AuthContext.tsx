import React, { createContext, useState, ReactNode } from "react";
import { login as apiLogin, logout as apiLogout } from "../api";

interface AuthContextProps {
  token: string | null;
  role: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextProps>(
  { token: null, role: null, login: async () => {}, logout: () => {} }
);

function readStoredSession(): { token: string | null; role: string | null } {
  const token = localStorage.getItem("token");
  if (!token) return { token: null, role: null };
  try {
    const encodedPayload = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
    if (!encodedPayload) throw new Error("Invalid token");
    const payload = JSON.parse(atob(encodedPayload));
    if (typeof payload.rol !== "string" || (payload.exp && payload.exp * 1000 <= Date.now())) {
      throw new Error("Expired or invalid token");
    }
    return { token, role: payload.rol };
  } catch {
    localStorage.removeItem("token");
    return { token: null, role: null };
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session, setSession] = useState(readStoredSession);

  const login = async (username: string, password: string) => {
    const data = await apiLogin(username, password);
    setSession({ token: data.token, role: data.user.role });
  };

  const logout = () => {
    apiLogout();
    setSession({ token: null, role: null });
  };

  return (
    <AuthContext.Provider value={{ ...session, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
