import { FormEvent, useContext, useState } from "react";
import {
  IonButton,
  IonAlert,
  IonContent,
  IonInput,
  IonItem,
  IonLabel,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from "@ionic/react";
import { useHistory } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { cajaEstaCerrada } from "../api";

export default function ChangePasswordPage() {
  const { changePassword, logout, username, role } = useContext(AuthContext);
  const history = useHistory();
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoutAlert, setLogoutAlert] = useState<string | null>(null);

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
      setLogoutAlert("Hay una caja abierta. Cambia tu contraseña, ciérrala y luego podrás cerrar sesión.");
    } catch (requestError) {
      setLogoutAlert(`No se pudo verificar el estado de la caja. La sesión sigue activa. ${(requestError as Error).message}`);
    }
  };

  const submit = async (event: FormEvent) => {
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
      history.replace("/");
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonToolbar color="primary"><IonTitle>Cambiar contraseña</IonTitle></IonToolbar>
      <IonContent className="ion-padding">
        <IonAlert
          isOpen={logoutAlert !== null}
          header="No se puede cerrar sesión"
          message={logoutAlert ?? ""}
          buttons={["Entendido"]}
          onDidDismiss={() => setLogoutAlert(null)}
        />
        <form onSubmit={(event) => void submit(event)}>
          <h1 className="h4">Crea tu nueva contraseña</h1>
          <p>Hola {username}. Debes reemplazar tu contraseña temporal para continuar.</p>
          {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
          <IonItem>
            <IonLabel position="stacked">Nueva contraseña (mínimo 12 caracteres)</IonLabel>
            <IonInput
              type="password"
              autocomplete="new-password"
              minlength={12}
              maxlength={200}
              value={newPassword}
              onIonInput={(event) => setNewPassword(event.detail.value ?? "")}
              required
            />
          </IonItem>
          <IonItem>
            <IonLabel position="stacked">Confirmar nueva contraseña</IonLabel>
            <IonInput
              type="password"
              autocomplete="new-password"
              minlength={12}
              maxlength={200}
              value={confirmation}
              onIonInput={(event) => setConfirmation(event.detail.value ?? "")}
              required
            />
          </IonItem>
          <IonButton className="mt-3" expand="block" type="submit" disabled={loading}>
            {loading ? "Actualizando..." : "Guardar contraseña"}
          </IonButton>
          <IonButton expand="block" fill="clear" type="button" onClick={() => void handleLogout()}>Cerrar sesión</IonButton>
        </form>
      </IonContent>
    </IonPage>
  );
}
