import { FormEvent, useContext, useEffect, useState } from "react";
import {
  IonButton,
  IonContent,
  IonHeader,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar
} from "@ionic/react";
import { fetchWithAuth } from "../api";
import { AuthContext } from "../context/AuthContext";

interface Medicine {
  id: number;
  nombre: string;
  stock: number;
  precioVenta: number;
}

interface PurchaseDetail {
  id: number;
  medicamentoId: number;
  medicamento: { nombre: string };
  cantidad: number;
  precioCompra: number;
  fechaVencimiento: string;
}

interface Purchase {
  id: number;
  numero: string | null;
  estado: string;
  proveedorId: number;
  proveedor: { nombre: string };
  detalles: PurchaseDetail[];
}

interface CartItem {
  medicamentoId: number;
  nombre: string;
  cantidad: number;
  precioCompra: number;
  fechaVencimiento: string;
}

interface EditableItem {
  medicamentoId: number;
  cantidad: string;
  precioCompra: string;
  fechaVencimiento: string;
}

export default function ComprasPage() {
  const { role } = useContext(AuthContext);
  const [orders, setOrders] = useState<Purchase[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [providers, setProviders] = useState<Array<{ id: number; nombre: string }>>([]);
  const [recommendations, setRecommendations] = useState<{ stockBajo: Array<{ medicamentoId: number; medicamento: string; stock: number; stockMinimo: number; cantidadSugerida: number }>; porVencer: Array<{ medicamentoId: number; medicamento: string; lote: string; cantidad: number; vencimiento: string }> }>({ stockBajo: [], porVencer: [] });
  const [providerId, setProviderId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const [medicineSearch, setMedicineSearch] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftProviderId, setDraftProviderId] = useState("");
  const [draftItems, setDraftItems] = useState<EditableItem[]>([]);

  const refresh = async () => {
    try {
      const [ordersData, catalogData, recommendationData] = await Promise.all([
        fetchWithAuth("/compras"),
        fetchWithAuth("/compras/catalogos"),
        fetchWithAuth("/compras/recomendaciones")
      ]);
      setOrders(ordersData);
      setProviders(catalogData.proveedores);
      setMedicines(catalogData.medicamentos);
      setRecommendations(recommendationData);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const addItem = () => {
    const medicine = medicines.find((item) => item.id === Number(medicineId));
    const cantidad = Number(quantity);
    const precioCompra = Number(price);
    if (!medicine || !Number.isInteger(cantidad) || cantidad <= 0 || price.trim() === "" || !Number.isFinite(precioCompra) || precioCompra < 0 || !expiry) {
      setError("Completa todos los datos del producto.");
      return;
    }
    setCart((current) => [...current, {
      medicamentoId: medicine.id,
      nombre: medicine.nombre,
      cantidad,
      precioCompra,
      fechaVencimiento: expiry
    }]);
    setMedicineId("");
    setMedicineSearch("");
    setQuantity("1");
    setPrice("");
    setExpiry("");
    setError("");
  };

  const createPurchase = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await fetchWithAuth("/compras", {
        method: "POST",
        body: JSON.stringify({
          proveedorId: Number(providerId),
          items: cart.map(({ medicamentoId, cantidad, precioCompra, fechaVencimiento }) => ({
            medicamentoId,
            cantidad,
            precioCompra,
            fechaVencimiento: new Date(`${fechaVencimiento}T12:00:00`).toISOString()
          }))
        })
      });
      setCart([]);
      setProviderId("");
      setMessage(role === "Colaborador" ? "Sugerencia enviada para aprobación." : "Compra registrada.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const approve = async (id: number) => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await fetchWithAuth(`/compras/${id}/aprobar`, { method: "PATCH" });
      setMessage("Sugerencia aprobada.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const editSuggestion = (order: Purchase) => {
    setEditingId(order.id);
    setDraftProviderId(String(order.proveedorId));
    setDraftItems(order.detalles.map((detail) => ({
      medicamentoId: detail.medicamentoId,
      cantidad: String(detail.cantidad),
      precioCompra: String(detail.precioCompra),
      fechaVencimiento: detail.fechaVencimiento.slice(0, 10)
    })));
  };

  const saveSuggestion = async (id: number) => {
    if (!draftProviderId || draftItems.length === 0 || draftItems.some((item) =>
      item.cantidad.trim() === ""
      || !Number.isInteger(Number(item.cantidad))
      || Number(item.cantidad) <= 0
      || item.precioCompra.trim() === ""
      || !Number.isFinite(Number(item.precioCompra))
      || Number(item.precioCompra) < 0
      || !/^\d{4}-\d{2}-\d{2}$/.test(item.fechaVencimiento)
    )) {
      setError("La sugerencia debe tener proveedor y productos válidos.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await fetchWithAuth(`/compras/${id}/sugerencia`, {
        method: "PATCH",
        body: JSON.stringify({
          proveedorId: Number(draftProviderId),
          items: draftItems.map((item) => ({
            ...item,
            cantidad: Number(item.cantidad),
            precioCompra: Number(item.precioCompra),
            fechaVencimiento: new Date(`${item.fechaVencimiento}T12:00:00`).toISOString()
          }))
        })
      });
      setEditingId(null);
      setMessage("Sugerencia actualizada.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const cancelSuggestion = async (id: number) => {
    if (!window.confirm("¿Anular esta sugerencia de compra?")) return;
    setLoading(true);
    setError("");
    try {
      await fetchWithAuth(`/compras/${id}/anular`, { method: "PATCH" });
      setMessage("Sugerencia anulada.");
      setEditingId(null);
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const receive = async (id: number) => {
    setLoading(true);
    try {
      await fetchWithAuth(`/compras/${id}/recibir`, { method: "PATCH" });
      setMessage("Compra recibida y registrada en el Kardex.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonHeader><IonToolbar color="primary"><IonTitle>Compras</IonTitle></IonToolbar></IonHeader>
      <IonContent className="ion-padding">
        {error && <IonText color="danger"><p>{error}</p></IonText>}
        {message && <IonText color="success"><p>{message}</p></IonText>}

        <h2>Recomendaciones</h2>
        <h3>Stock bajo</h3>
        {recommendations.stockBajo.map((item) => (
          <p key={item.medicamentoId}>{item.medicamento}: {item.stock}/{item.stockMinimo} · sugerido {item.cantidadSugerida}</p>
        ))}
        {recommendations.stockBajo.length === 0 && <p>Sin alertas de stock.</p>}
        <h3>Por vencer</h3>
        {recommendations.porVencer.map((item) => (
          <p key={`${item.medicamentoId}-${item.lote}`}>{item.medicamento} · {item.lote}: {item.cantidad} · {new Date(item.vencimiento).toLocaleDateString()}</p>
        ))}
        {recommendations.porVencer.length === 0 && <p>Sin lotes por vencer.</p>}

        <form onSubmit={(event) => void createPurchase(event)}>
          <h2>{role === "Colaborador" ? "Sugerir compra" : "Nueva compra"}</h2>
          <label>Proveedor</label>
          <select className="form-select mb-2" value={providerId} onChange={(event) => setProviderId(event.target.value)} required>
            <option value="">Selecciona proveedor</option>
            {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.nombre}</option>)}
          </select>
          <label htmlFor="purchase-product">Producto (buscar o seleccionar)</label>
          <input
            id="purchase-product"
            className="form-control mb-2"
            list="purchase-product-options"
            autoComplete="off"
            placeholder="Escribe nombre o ID"
            value={medicineSearch}
            onChange={(event) => {
              const value = event.target.value;
              const match = medicines.find((medicine) =>
                medicine.nombre.toLocaleLowerCase("es") === value.trim().toLocaleLowerCase("es")
                || String(medicine.id) === value.trim()
              );
              setMedicineSearch(value);
              setMedicineId(match ? String(match.id) : "");
              setPrice(match ? String(match.precioVenta * 0.6) : "");
            }}
          />
          <datalist id="purchase-product-options">
            {medicines.map((medicine) => <option key={medicine.id} value={medicine.nombre} label={`Stock ${medicine.stock} · ID ${medicine.id}`} />)}
          </datalist>
          <label>Cantidad</label>
          <input className="form-control mb-2" type="number" min="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          <label>Precio unitario</label>
          <input className="form-control mb-2" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
          <label>Vencimiento</label>
          <input className="form-control mb-2" type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
          <IonButton type="button" fill="outline" onClick={addItem}>Agregar producto</IonButton>

          {cart.map((item) => (
            <p key={item.medicamentoId}>{item.cantidad} × {item.nombre} · S/ {(item.cantidad * item.precioCompra).toFixed(2)}</p>
          ))}
          <IonButton type="submit" disabled={loading || !providerId || cart.length === 0}>
            {loading ? "Guardando..." : role === "Colaborador" ? "Enviar sugerencia" : "Registrar compra"}
          </IonButton>
        </form>

        <h2>Compras registradas</h2>
        {orders.map((order) => (
          <article className="mb-3" key={order.id}>
            <strong>{order.numero ?? `Compra #${order.id}`}</strong>
            <p>{order.proveedor.nombre} · {order.estado}</p>
            {order.detalles.map((detail) => (
              <p className="small mb-1" key={detail.id}>{detail.cantidad} × {detail.medicamento.nombre} · S/ {detail.precioCompra.toFixed(2)}</p>
            ))}
            {role === "Administrador" && order.estado === "SUGERIDO" && editingId !== order.id && (
              <>
                <IonButton type="button" size="small" fill="outline" onClick={() => editSuggestion(order)}>Modificar</IonButton>
                <IonButton type="button" size="small" color="warning" onClick={() => void approve(order.id)}>Aprobar</IonButton>
                <IonButton type="button" size="small" color="danger" fill="outline" onClick={() => void cancelSuggestion(order.id)}>Anular</IonButton>
              </>
            )}
            {(order.estado === "PENDIENTE" || order.estado === "APROBADO") && role !== "Colaborador" && <IonButton size="small" onClick={() => void receive(order.id)}>Recibir</IonButton>}
            {editingId === order.id && (
              <section className="mt-3">
                <label>Proveedor</label>
                <select className="form-select mb-2" value={draftProviderId} onChange={(event) => setDraftProviderId(event.target.value)}>
                  {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.nombre}</option>)}
                </select>
                {draftItems.map((item, index) => (
                  <div className="border rounded p-2 mb-2" key={`${order.id}-${index}`}>
                    <select className="form-select mb-2" aria-label={`Producto ${index + 1}`} value={item.medicamentoId} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, medicamentoId: Number(event.target.value) } : line))}>
                      {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.nombre}</option>)}
                    </select>
                    <input className="form-control mb-2" aria-label={`Cantidad ${index + 1}`} type="number" min="1" value={item.cantidad} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, cantidad: event.target.value } : line))} />
                    <input className="form-control mb-2" aria-label={`Precio ${index + 1}`} type="number" min="0" step="0.01" value={item.precioCompra} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, precioCompra: event.target.value } : line))} />
                    <input className="form-control mb-2" aria-label={`Vencimiento ${index + 1}`} type="date" value={item.fechaVencimiento} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, fechaVencimiento: event.target.value } : line))} />
                    <IonButton type="button" size="small" color="danger" fill="outline" onClick={() => setDraftItems((current) => current.filter((_, lineIndex) => lineIndex !== index))}>Quitar producto</IonButton>
                  </div>
                ))}
                <IonButton type="button" size="small" onClick={() => setDraftItems((current) => [...current, {
                  medicamentoId: medicines[0]?.id ?? 0,
                  cantidad: "1",
                  precioCompra: medicines[0] ? String(medicines[0].precioVenta * 0.6) : "0",
                  fechaVencimiento: ""
                }])} disabled={medicines.length === 0}>Agregar producto</IonButton>
                <IonButton type="button" size="small" onClick={() => void saveSuggestion(order.id)} disabled={loading || draftItems.length === 0}>Guardar cambios</IonButton>
                <IonButton type="button" size="small" fill="clear" onClick={() => setEditingId(null)}>Cancelar</IonButton>
              </section>
            )}
          </article>
        ))}
      </IonContent>
    </IonPage>
  );
}
