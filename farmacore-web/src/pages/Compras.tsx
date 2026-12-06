import { FormEvent, useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../api";

interface Provider {
  id: number;
  nombre: string;
}

interface Medicine {
  id: number;
  nombre: string;
}

interface PurchaseOrder {
  id: number;
  estado: string;
  proveedor: Provider;
}

export const ComprasPage: React.FC = () => {
  const [pedidos, setPedidos] = useState<PurchaseOrder[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [providerId, setProviderId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [purchasePrice, setPurchasePrice] = useState("0.5");
  const [expiry, setExpiry] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [orders, catalogs] = await Promise.all([
        fetchWithAuth("/compras"),
        fetchWithAuth("/compras/catalogos")
      ]);
      setPedidos(orders);
      setProviders(catalogs.proveedores);
      setMedicines(catalogs.medicamentos);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createOrder = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await fetchWithAuth("/compras", {
        method: "POST",
        body: JSON.stringify({
          proveedorId: Number(providerId),
          items: [{
            medicamentoId: Number(medicineId),
            cantidad: Number(quantity),
            precioCompra: Number(purchasePrice),
            fechaVencimiento: new Date(`${expiry}T12:00:00`).toISOString()
          }]
        })
      });
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const receiveOrder = async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      await fetchWithAuth(`/compras/${id}/recibir`, { method: "PATCH" });
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2>Compras</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <form className="card card-body gap-3 mb-4" onSubmit={(event) => void createOrder(event)}>
        <h3 className="h5">Crear pedido a proveedor</h3>
        <label htmlFor="provider" className="form-label">Proveedor</label>
        <select id="provider" className="form-select" value={providerId} onChange={(event) => setProviderId(event.target.value)} required>
          <option value="">Selecciona proveedor</option>
          {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.nombre}</option>)}
        </select>
        <label htmlFor="medicine" className="form-label">Medicamento</label>
        <select id="medicine" className="form-select" value={medicineId} onChange={(event) => setMedicineId(event.target.value)} required>
          <option value="">Selecciona medicamento</option>
          {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.nombre}</option>)}
        </select>
        <div className="row g-3">
          <div className="col-md-4">
            <label htmlFor="quantity" className="form-label">Cantidad</label>
            <input id="quantity" className="form-control" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
          </div>
          <div className="col-md-4">
            <label htmlFor="purchase-price" className="form-label">Precio de compra (S/)</label>
            <input id="purchase-price" className="form-control" type="number" min="0" step="0.01" value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} required />
          </div>
          <div className="col-md-4">
            <label htmlFor="expiry" className="form-label">Vencimiento del lote</label>
            <input id="expiry" className="form-control" type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} required />
          </div>
        </div>
        <button className="btn btn-primary align-self-start" type="submit" disabled={loading || providers.length === 0 || medicines.length === 0}>
          {loading ? "Guardando..." : "Crear pedido"}
        </button>
      </form>
      <h3 className="h5">Pedidos</h3>
      <ul className="list-group">
        {pedidos.map((pedido) => (
          <li className="list-group-item d-flex justify-content-between align-items-center" key={pedido.id}>
            <span>Pedido #{pedido.id} — {pedido.proveedor.nombre} — {pedido.estado}</span>
            {pedido.estado === "PENDIENTE" && (
              <button className="btn btn-sm btn-outline-primary" type="button" disabled={loading} onClick={() => void receiveOrder(pedido.id)}>
                Recibir
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
