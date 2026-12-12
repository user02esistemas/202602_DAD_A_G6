import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  IonButton,
  IonContent,
  IonInput,
  IonItem,
  IonLabel,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTitle,
  IonToolbar
} from "@ionic/react";
import { fetchWithAuth } from "../api";

interface User {
  id: number;
  username: string;
  nombre: string;
  role: string;
  debeCambiarClave: boolean;
}

const roles = ["Administrador", "Colaborador", "Almacenero"];

export default function UsuariosPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [nombre, setNombre] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("Colaborador");
  const [initialPassword, setInitialPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUsers(await fetchWithAuth("/users"));
      setError("");
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await fetchWithAuth("/users", {
        method: "POST",
        body: JSON.stringify({ username, nombre, role, password: initialPassword })
      });
      setMessage(`Usuario ${username} creado. Tendrá que cambiar su contraseña al ingresar por primera vez.`);
      setNombre("");
      setUsername("");
      setRole("Colaborador");
      setInitialPassword("");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonToolbar color="primary"><IonTitle>Usuarios</IonTitle></IonToolbar>
      <IonContent className="ion-padding">
        {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
        {message && <IonText color="success"><p role="status">{message}</p></IonText>}

        <form onSubmit={(event) => void createUser(event)}>
          <h1 className="h4">Crear usuario</h1>
          <IonItem>
            <IonLabel position="stacked">Nombre completo</IonLabel>
            <IonInput value={nombre} maxlength={200} onIonInput={(event) => setNombre(event.detail.value ?? "")} required />
          </IonItem>
          <IonItem>
            <IonLabel position="stacked">Usuario</IonLabel>
            <IonInput value={username} minlength={3} maxlength={100} onIonInput={(event) => setUsername(event.detail.value ?? "")} required />
          </IonItem>
          <IonItem>
            <IonLabel position="stacked">Rol</IonLabel>
            <IonSelect value={role} onIonChange={(event) => setRole(event.detail.value)}>
              {roles.map((item) => <IonSelectOption key={item} value={item}>{item}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          <IonItem>
            <IonLabel position="stacked">Contraseña temporal (mínimo 12 caracteres)</IonLabel>
            <IonInput
              type="password"
              autocomplete="new-password"
              minlength={12}
              maxlength={200}
              value={initialPassword}
              onIonInput={(event) => setInitialPassword(event.detail.value ?? "")}
              required
            />
          </IonItem>
          <p className="ion-padding-start">El usuario deberá crear otra contraseña en su primer ingreso.</p>
          <IonButton className="mt-2" expand="block" type="submit" disabled={loading}>
            {loading ? "Creando..." : "Crear usuario"}
          </IonButton>
        </form>

        <h2 className="h5 mt-4">Usuarios registrados</h2>
        {users.map((user) => (
          <IonItem key={user.id}>
            <IonLabel>
              <h3>{user.nombre}</h3>
              <p>@{user.username} · {user.role}</p>
              <p>{user.debeCambiarClave ? "Cambio de contraseña pendiente" : "Contraseña actualizada"}</p>
            </IonLabel>
          </IonItem>
        ))}
        {users.length === 0 && <p>No hay usuarios registrados.</p>}
      </IonContent>
    </IonPage>
  );
}
