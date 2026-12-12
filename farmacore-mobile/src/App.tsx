import { IonApp, IonRouterOutlet, IonMenu, IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel, IonButton, IonAlert } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Route, Redirect } from 'react-router-dom';

import LoginPage from './pages/Login';
import DashboardPage from './pages/Dashboard';
import UsuariosPage from './pages/Usuarios';
import CajaPage from './pages/Caja';
import VentasPage from './pages/Ventas';
import InventarioPage from './pages/Inventario';
import ComprasPage from './pages/Compras';
import ReportesPage from './pages/Reportes';
import ChangePasswordPage from './pages/ChangePassword';

import { AuthProvider, AuthContext } from './context/AuthContext';
import { useContext } from 'react';
import { useState } from 'react';
import { cajaEstaCerrada } from './api';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, mustChangePassword } = useContext(AuthContext);
  if (!token) return <Redirect to="/login" />;
  return mustChangePassword ? <Redirect to="/cambiar-clave" /> : children;
};

const RequirePasswordChange: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, mustChangePassword } = useContext(AuthContext);
  if (!token) return <Redirect to="/login" />;
  return mustChangePassword ? children : <Redirect to="/" />;
};

const RequireRole: React.FC<{ roles: string[]; children: React.ReactNode }> = ({ roles, children }) => {
  const { role } = useContext(AuthContext);
  return role && roles.includes(role) ? children : <Redirect to="/" />;
};

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

function AppRoutes() {
  const { role: menuRole, username, name, logout } = useContext(AuthContext);
  const [logoutAlert, setLogoutAlert] = useState<{ header: string; message: string } | null>(null);

  const handleLogout = async () => {
    if (menuRole !== "Administrador" && menuRole !== "Colaborador") {
      logout();
      return;
    }

    try {
      if (await cajaEstaCerrada()) {
        logout();
        return;
      }
      setLogoutAlert({
        header: "Caja abierta",
        message: "Debes cerrar la caja antes de cambiar de usuario o cerrar sesión. Cierra esta alerta y ve a Caja."
      });
    } catch (error) {
      setLogoutAlert({
        header: "No se pudo verificar la caja",
        message: `La sesión sigue activa. ${(error as Error).message}`
      });
    }
  };

  return (
    <IonApp>
      <IonReactRouter>
          <IonAlert
            isOpen={logoutAlert !== null}
            header={logoutAlert?.header}
            message={logoutAlert?.message}
            buttons={["Entendido"]}
            onDidDismiss={() => setLogoutAlert(null)}
          />
          <IonMenu contentId="main">
            <IonHeader>
              <IonToolbar color="primary">
                <IonTitle>FarmaCore</IonTitle>
              </IonToolbar>
            </IonHeader>
            <IonContent>
              <IonItem routerLink="/" routerDirection="none">
                <IonLabel>Dashboard</IonLabel>
              </IonItem>
              {menuRole === "Administrador" && <IonItem routerLink="/usuarios" routerDirection="none"><IonLabel>Usuarios</IonLabel></IonItem>}
              {(menuRole === "Administrador" || menuRole === "Colaborador") && <IonItem routerLink="/caja" routerDirection="none">
                <IonLabel>Caja</IonLabel>
              </IonItem>}
              {(menuRole === "Administrador" || menuRole === "Colaborador") && <IonItem routerLink="/ventas" routerDirection="none">
                <IonLabel>Ventas</IonLabel>
              </IonItem>}
              {(menuRole === "Administrador" || menuRole === "Almacenero") && <IonItem routerLink="/inventario" routerDirection="none">
                <IonLabel>Inventario</IonLabel>
              </IonItem>}
              {(menuRole === "Administrador" || menuRole === "Almacenero" || menuRole === "Colaborador") && <IonItem routerLink="/compras" routerDirection="none">
                <IonLabel>Compras</IonLabel>
              </IonItem>}
              {menuRole === "Administrador" && <IonItem routerLink="/reportes" routerDirection="none">
                <IonLabel>Reportes</IonLabel>
              </IonItem>}
              <IonItem>
                <IonLabel>{name ?? username ?? "Usuario"} <small>{username ? `@${username}` : menuRole}</small></IonLabel>
              </IonItem>
              <IonButton expand="block" fill="clear" onClick={() => void handleLogout()}>Cerrar sesión</IonButton>
            </IonContent>
          </IonMenu>

          <IonRouterOutlet id="main">
            <Route path="/login" component={LoginPage} exact />
            <Route path="/cambiar-clave" render={() => (
              <RequirePasswordChange><ChangePasswordPage /></RequirePasswordChange>
            )} />
            <Route path="/" render={() => (
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            )} exact />
            <Route path="/usuarios" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador"]}><UsuariosPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/caja" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Colaborador"]}><CajaPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/ventas" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Colaborador"]}><VentasPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/inventario" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Almacenero"]}><InventarioPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/compras" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Almacenero", "Colaborador"]}><ComprasPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/reportes" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador"]}><ReportesPage /></RequireRole>
              </RequireAuth>
            )} />
          </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}
