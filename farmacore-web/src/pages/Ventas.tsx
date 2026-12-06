import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";

interface InventoryLot {
  id: number;
  medicamentoId: number;
  medicamento: string;
  cantidad: number;
  vencimiento: string;
  precioVenta: number;
}

interface Sale {
  id: number;
  total: number;
  createdAt: string;
  metodoPago: string;
}

interface Client {
  id: number;
  nombre: string;
  documento: string | null;
}

export const VentasPage: React.FC = () => {
  const [ventas, setVentas] = useState<Sale[]>([]);
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [medicamentoId, setMedicamentoId] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [clienteId, setClienteId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientDocument, setClientDocument] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [salesData, inventoryData, clientsData] = await Promise.all([
        fetchWithAuth("/ventas"),
        fetchWithAuth("/inventario"),
        fetchWithAuth("/clientes")
      ]);
      setVentas(salesData);
      setLots(inventoryData);
      setClients(clientsData);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const medicines = useMemo(() => {
    const now = Date.now();
    const available = new Map<number, { id: number; name: string; stock: number; price: number }>();
    for (const lot of lots) {
      if (new Date(lot.vencimiento).getTime() <= now || lot.cantidad <= 0) continue;
      const item = available.get(lot.medicamentoId) ?? {
        id: lot.medicamentoId, name: lot.medicamento, stock: 0, price: lot.precioVenta
      };
      item.stock += lot.cantidad;
      available.set(lot.medicamentoId, item);
    }
    return [...available.values()];
  }, [lots]);

  const createSale = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await fetchWithAuth("/ventas", {
        method: "POST",
        body: JSON.stringify({
          metodoPago,
          ...(clienteId ? { clienteId: Number(clienteId) } : {}),
          items: [{ medicamentoId: Number(medicamentoId), cantidad: Number(cantidad) }]
        })
      });
      setMessage(`Venta ${result.codigo} registrada por S/ ${Number(result.total).toFixed(2)}.`);
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const registerClient = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const client = await fetchWithAuth("/clientes", {
        method: "POST",
        body: JSON.stringify({ nombre: clientName, documento: clientDocument })
      });
      setClients((current) => [...current, client]);
      setClienteId(String(client.id));
      setClientName("");
      setClientDocument("");
      setMessage(`Cliente ${client.nombre} registrado.`);
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2>Ventas</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      <section className="card card-body gap-3 mb-4">
        <h3 className="h5">Registrar cliente</h3>
        <div className="row g-3">
          <div className="col-md-6">
            <label htmlFor="client-name" className="form-label">Nombre</label>
            <input id="client-name" className="form-control" value={clientName} onChange={(event) => setClientName(event.target.value)} />
          </div>
          <div className="col-md-6">
            <label htmlFor="client-document" className="form-label">Documento</label>
            <input id="client-document" className="form-control" value={clientDocument} onChange={(event) => setClientDocument(event.target.value)} />
          </div>
        </div>
        <button
          className="btn btn-outline-primary align-self-start"
          type="button"
          disabled={loading || clientName.trim().length < 2 || !clientDocument.trim()}
          onClick={() => void registerClient()}
        >
          Registrar cliente
        </button>
      </section>
      <form className="card card-body gap-3 mb-4" onSubmit={(event) => void createSale(event)}>
        <h3 className="h5">Registrar venta</h3>
        <label htmlFor="client" className="form-label">Cliente (opcional)</label>
        <select id="client" className="form-select" value={clienteId} onChange={(event) => setClienteId(event.target.value)}>
          <option value="">Venta sin cliente</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>{client.nombre} — {client.documento}</option>
          ))}
        </select>
        <label htmlFor="medicine" className="form-label">Medicamento</label>
        <select
          id="medicine"
          className="form-select"
          value={medicamentoId}
          onChange={(event) => setMedicamentoId(event.target.value)}
          required
        >
          <option value="">Selecciona un medicamento</option>
          {medicines.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} — stock {item.stock} — S/ {item.price.toFixed(2)}
            </option>
          ))}
        </select>
        <label htmlFor="quantity" className="form-label">Cantidad</label>
        <input
          id="quantity"
          className="form-control"
          type="number"
          min="1"
          step="1"
          value={cantidad}
          onChange={(event) => setCantidad(event.target.value)}
          required
        />
        <label htmlFor="payment" className="form-label">Método de pago</label>
        <select id="payment" className="form-select" value={metodoPago} onChange={(event) => setMetodoPago(event.target.value)}>
          <option value="EFECTIVO">Efectivo</option>
          <option value="TARJETA">Tarjeta</option>
          <option value="TRANSFERENCIA">Transferencia</option>
        </select>
        <button className="btn btn-primary align-self-start" type="submit" disabled={loading || medicines.length === 0}>
          {loading ? "Registrando..." : "Confirmar venta"}
        </button>
      </form>
      <h3 className="h5">Historial de ventas</h3>
      <ul className="list-group">
        {ventas.map((sale) => (
          <li className="list-group-item" key={sale.id}>
            Venta #{sale.id} — S/ {sale.total.toFixed(2)} — {sale.metodoPago} — {new Date(sale.createdAt).toLocaleString()}
          </li>
        ))}
      </ul>
    </div>
  );
};
