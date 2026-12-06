import { useCallback, useEffect, useState } from "react";
import { IonButton, IonContent, IonHeader, IonPage, IonText, IonTitle, IonToolbar } from "@ionic/react";
import { fetchWithAuth } from "../api";

interface JsonPageProps {
  title: string;
  endpoint: string;
}

export default function JsonPage({ title, endpoint }: JsonPageProps) {
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchWithAuth(endpoint));
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>{title}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <IonButton onClick={() => void load()} disabled={loading}>
          {loading ? "Cargando..." : "Actualizar"}
        </IonButton>
        {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
        {!error && data !== null && <pre className="text-wrap">{JSON.stringify(data, null, 2)}</pre>}
      </IonContent>
    </IonPage>
  );
}
