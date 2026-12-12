import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from "@ionic/react";
import { fetchWithAuth } from "../api";

interface Caja {
  id: number;
  apertura: number;
  openedAt: string;
  cantidadVentas: number;
  unidadesVendidas: number;
  totalVentas: number;
  gananciaReal: number;
}

interface CajaSummary {
  cantidadVentas: number;
  unidadesVendidas: number;
  totalVentas: number;
  gananciaReal: number;
}

export default function CajaPage() {
  const [caja, setCaja] = useState<Caja | null>(null);
  const [openingAmount, setOpeningAmount] = useState("0");
  const [summary, setSummary] = useState<CajaSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setCaja(await fetchWithAuth("/caja/status"));
      setError(null);
    } catch (requestError) {
      const message = (requestError as Error).message;
      if (message.includes("API error: 404")) {
        setCaja(null);
        setError(null);
      } else {
        setError(message);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openCaja = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      setCaja(await fetchWithAuth("/caja/abrir", {
        method: "POST",
        body: JSON.stringify({ montoApertura: Number(openingAmount) })
      }));
      setSummary(null);
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const closeCaja = async () => {
    if (!caja) return;
    setLoading(true);
    setError(null);
    try {
      setSummary(await fetchWithAuth(`/caja/${caja.id}/cerrar`, { method: "POST" }));
      setCaja(null);
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary"><IonTitle>Caja</IonTitle></IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
        {caja ? (
          <>
            <p>Abierta desde {new Date(caja.openedAt).toLocaleString()}</p>
            <p>Monto inicial: S/ {caja.apertura.toFixed(2)}</p>
            <p>Ventas desde la apertura: S/ {caja.totalVentas.toFixed(2)} ({caja.cantidadVentas})</p>
            <p>Unidades vendidas: {caja.unidadesVendidas}</p>
            <p>Ganancia estimada: S/ {caja.gananciaReal.toFixed(2)}</p>
            <IonButton color="primary" onClick={() => void closeCaja()} disabled={loading}>
              {loading ? "Procesando..." : "Cerrar caja"}
            </IonButton>
          </>
        ) : (
          <form onSubmit={(event) => void openCaja(event)}>
            <IonItem>
              <IonLabel position="stacked">Monto inicial (S/)</IonLabel>
              <IonInput
                type="number"
                min="0"
                step="0.01"
                value={openingAmount}
                onIonInput={(event) => setOpeningAmount(event.detail.value ?? "0")}
                required
              />
            </IonItem>
            <IonButton className="mt-3" type="submit" disabled={loading}>
              {loading ? "Procesando..." : "Abrir caja"}
            </IonButton>
          </form>
        )}
        {summary && (
          <section className="mt-3">
            <h2 className="h5">Resumen de cierre</h2>
            <p>Unidades: {summary.unidadesVendidas}</p>
            <p>Ventas: S/ {summary.totalVentas.toFixed(2)} ({summary.cantidadVentas} comprobantes)</p>
            <p>Ganancia: S/ {summary.gananciaReal.toFixed(2)}</p>
          </section>
        )}
      </IonContent>
    </IonPage>
  );
}
