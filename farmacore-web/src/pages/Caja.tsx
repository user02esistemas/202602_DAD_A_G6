import { FormEvent, useCallback, useEffect, useState } from "react";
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
  closedAt: string;
}

export const CajaPage: React.FC = () => {
  const [caja, setCaja] = useState<Caja | null>(null);
  const [montoApertura, setMontoApertura] = useState("0");
  const [summary, setSummary] = useState<CajaSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setCaja(await fetchWithAuth("/caja/status"));
    } catch (requestError) {
      const message = (requestError as Error).message;
      if (message.includes("API error: 404")) {
        setCaja(null);
        return;
      }
      setError(message);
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
      const opened = await fetchWithAuth("/caja/abrir", {
        method: "POST",
        body: JSON.stringify({ montoApertura: Number(montoApertura) })
      });
      setCaja(opened);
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
    <div className="container mt-5">
      <h2>Caja</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {caja ? (
        <section className="card card-body">
          <p>Abierta desde {new Date(caja.openedAt).toLocaleString()}</p>
          <p>Monto de apertura: S/ {caja.apertura.toFixed(2)}</p>
          <p>Ventas desde la apertura: S/ {caja.totalVentas.toFixed(2)} ({caja.cantidadVentas} comprobantes)</p>
          <p>Unidades vendidas: {caja.unidadesVendidas}</p>
          <p>Ganancia estimada: S/ {caja.gananciaReal.toFixed(2)}</p>
          <button className="btn btn-primary align-self-start" onClick={() => void closeCaja()} disabled={loading}>
            {loading ? "Procesando..." : "Cerrar caja"}
          </button>
        </section>
      ) : (
        <form className="card card-body gap-3" onSubmit={(event) => void openCaja(event)}>
          <label htmlFor="montoApertura" className="form-label">Monto inicial (S/)</label>
          <input
            id="montoApertura"
            className="form-control"
            type="number"
            min="0"
            step="0.01"
            value={montoApertura}
            onChange={(event) => setMontoApertura(event.target.value)}
            required
          />
          <button className="btn btn-primary align-self-start" type="submit" disabled={loading}>
            {loading ? "Procesando..." : "Abrir caja"}
          </button>
        </form>
      )}
      {summary && (
        <section className="alert alert-success mt-3">
          Caja cerrada. {summary.cantidadVentas} ventas por S/ {summary.totalVentas.toFixed(2)};
          {summary.unidadesVendidas} unidades vendidas; ganancia: S/ {summary.gananciaReal.toFixed(2)}.
        </section>
      )}
    </div>
  );
};
