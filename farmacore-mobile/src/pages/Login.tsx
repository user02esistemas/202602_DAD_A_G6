import { useContext, useState } from "react";
import {
  IonButton,
  IonContent,
  IonInput,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from "@ionic/react";
import { useHistory } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

const quickUsers = [
  { username: "admin", role: "Administrador" },
  { username: "vendedor1", role: "Colaborador" },
  { username: "almacen1", role: "Almacenero" }
];

export default function LoginPage() {
  const { login } = useContext(AuthContext);
  const history = useHistory();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await login(username, password);
      history.replace("/");
    } catch (loginError) {
      setError((loginError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonToolbar color="primary">
        <IonTitle>FarmaCore - Iniciar sesión</IonTitle>
      </IonToolbar>
      <IonContent className="ion-padding">
        <form
          className="container mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <IonInput
            className="mb-3"
            label="Usuario"
            labelPlacement="stacked"
            value={username}
            onIonInput={(event) => setUsername(event.detail.value ?? "")}
            required
          />
          <IonInput
            className="mb-3"
            label="Contraseña"
            labelPlacement="stacked"
            type="password"
            value={password}
            onIonInput={(event) => setPassword(event.detail.value ?? "")}
            required
          />
          {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
          <IonButton className="mt-3" expand="block" type="submit" disabled={loading}>
            {loading ? "Ingresando..." : "Iniciar sesión"}
          </IonButton>
          <h2 className="h5 mt-4">Acceso rápido de prueba</h2>
          {quickUsers.map((user) => (
            <IonButton
              key={user.username}
              fill="outline"
              size="small"
              className="me-2"
              onClick={() => {
                setUsername(user.username);
                setPassword("123456");
              }}
            >
              {user.role}
            </IonButton>
          ))}
        </form>
      </IonContent>
    </IonPage>
  );
}
