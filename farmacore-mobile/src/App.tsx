import { IonApp, IonRouterOutlet, IonMenu, IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel, IonButton } from '@ionic/react';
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

import { AuthProvider, AuthContext } from './context/AuthContext';
import { useContext } from 'react';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useContext(AuthContext);
  return token ? children : <Redirect to="/login" />;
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
  const { role: menuRole, logout } = useContext(AuthContext);

  return (
    <IonApp>
      <IonReactRouter>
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
              <IonItem routerLink="/caja" routerDirection="none">
                <IonLabel>Caja</IonLabel>
              </IonItem>
              <IonItem routerLink="/ventas" routerDirection="none">
                <IonLabel>Ventas</IonLabel>
              </IonItem>
              {(menuRole === "Administrador" || menuRole === "Almacenero") && <IonItem routerLink="/inventario" routerDirection="none">
                <IonLabel>Inventario</IonLabel>
              </IonItem>}
              {(menuRole === "Administrador" || menuRole === "Almacenero") && <IonItem routerLink="/compras" routerDirection="none">
                <IonLabel>Compras</IonLabel>
              </IonItem>}
              {menuRole === "Administrador" && <IonItem routerLink="/reportes" routerDirection="none">
                <IonLabel>Reportes</IonLabel>
              </IonItem>}
              <IonButton expand="block" fill="clear" onClick={logout}>Cerrar sesión</IonButton>
            </IonContent>
          </IonMenu>

          <IonRouterOutlet id="main">
            <Route path="/login" component={LoginPage} exact />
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
                <CajaPage />
              </RequireAuth>
            )} />
            <Route path="/ventas" render={() => (
              <RequireAuth>
                <VentasPage />
              </RequireAuth>
            )} />
            <Route path="/inventario" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Almacenero"]}><InventarioPage /></RequireRole>
              </RequireAuth>
            )} />
            <Route path="/compras" render={() => (
              <RequireAuth>
                <RequireRole roles={["Administrador", "Almacenero"]}><ComprasPage /></RequireRole>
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
