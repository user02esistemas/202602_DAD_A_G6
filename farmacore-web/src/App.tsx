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

const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/*"
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

// Layout with navbar and nested routes
const Layout: React.FC = () => {
  const { role } = React.useContext(AuthContext);

  return (
    <div>
      <Navbar />
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/usuarios" element={role === "Administrador" ? <UsuariosPage /> : <Navigate to="/" replace />} />
        <Route path="/caja" element={<CajaPage />} />
        <Route path="/ventas" element={<VentasPage />} />
        <Route path="/inventario" element={role === "Administrador" || role === "Almacenero" ? <InventarioPage /> : <Navigate to="/" replace />} />
        <Route path="/compras" element={role === "Administrador" || role === "Almacenero" ? <ComprasPage /> : <Navigate to="/" replace />} />
        <Route path="/reportes" element={role === "Administrador" ? <ReportesPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
};

// HOC for protected routes
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = React.useContext(AuthContext);
  return token ? <>{children}</> : <Navigate to="/login" />;
};

export default App;