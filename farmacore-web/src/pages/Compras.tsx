import { FormEvent, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";
import { AuthContext } from "../context/AuthContext";

interface Provider {
  id: number;
  nombre: string;
}

interface Medicine {
  id: number;
  nombre: string;
  categoria: string;
  precioVenta: number;
  stockMinimo: number;
  stock: number;
}

interface PurchaseDetail {
  id: number;
  medicamentoId: number;
  medicamento: { nombre: string };
  cantidad: number;
  precioCompra: number;
  fechaVencimiento: string;
}

interface PurchaseOrder {
  id: number;
  numero: string | null;
  estado: string;
  createdAt: string;
  proveedor: Provider;
  usuario: { nombre: string; username: string } | null;
  detalles: PurchaseDetail[];
}

interface CartItem {
  medicamentoId: number;
  cantidad: number;
  precioCompra: number;
  fechaVencimiento: string;
  medicine: Medicine;
}

interface Recommendation {
  medicamentoId: number;
  medicamento: string;
  categoria: string;
  stock: number;
  stockMinimo: number;
  cantidadSugerida: number;
  lote?: string;
  cantidad?: number;
  vencimiento?: string;
  diasRestantes?: number;
}

interface PurchaseKardex {
  compra: { id: number; numero: string | null; proveedor: string; estado: string };
  movimientos: Array<{
    id: number;
    fecha: string;
    lote: string;
    producto: string;
    entrada: number;
    usuario: string;
    username: string;
  }>;
}

interface SuggestionItem {
  medicamentoId: number;
  cantidad: string;
  precioCompra: string;
  fechaVencimiento: string;
}

const currency = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

export const ComprasPage: React.FC = () => {
  const { role } = useContext(AuthContext);
  const [pedidos, setPedidos] = useState<PurchaseOrder[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [recommendations, setRecommendations] = useState<{ stockBajo: Recommendation[]; porVencer: Recommendation[] }>({
    stockBajo: [],
    porVencer: []
  });
  const [providerId, setProviderId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const [medicineSearch, setMedicineSearch] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [kardex, setKardex] = useState<PurchaseKardex | null>(null);
  const [kardexLoading, setKardexLoading] = useState(false);
  const [editingSuggestionId, setEditingSuggestionId] = useState<number | null>(null);
  const [draftProviderId, setDraftProviderId] = useState("");
  const [draftItems, setDraftItems] = useState<SuggestionItem[]>([]);
  const [newDraftMedicineId, setNewDraftMedicineId] = useState("");
  const [newDraftQuantity, setNewDraftQuantity] = useState("1");
  const [newDraftPrice, setNewDraftPrice] = useState("");
  const [newDraftExpiry, setNewDraftExpiry] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [orders, catalogs, recommendationsData] = await Promise.all([
        fetchWithAuth("/compras"),
        fetchWithAuth("/compras/catalogos"),
        fetchWithAuth("/compras/recomendaciones")
      ]);
      setPedidos(orders);
      setProviders(catalogs.proveedores);
      setMedicines(catalogs.medicamentos);
      setRecommendations(recommendationsData);
      setError(null);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const selectedMedicine = useMemo(
    () => medicines.find((medicine) => medicine.id === Number(medicineId)),
    [medicineId, medicines]
  );
  const addToCart = () => {
    if (!selectedMedicine) return;
    const cantidad = Number(quantity);
    const precioCompra = Number(purchasePrice);
    if (!Number.isInteger(cantidad) || cantidad <= 0 || purchasePrice.trim() === "" || !Number.isFinite(precioCompra) || precioCompra < 0 || !expiry) {
      setError("Completa cantidad, precio y vencimiento.");
      return;
    }
    const existing = cart.find((item) => item.medicamentoId === selectedMedicine.id);
    if (existing) {
      setCart((current) => current.map((item) => item.medicamentoId === selectedMedicine.id
        ? { ...item, cantidad: item.cantidad + cantidad, precioCompra, fechaVencimiento: expiry }
        : item));
    } else {
      setCart((current) => [...current, {
        medicamentoId: selectedMedicine.id,
        cantidad,
        precioCompra,
        fechaVencimiento: expiry,
        medicine: selectedMedicine
      }]);
    }
    setMedicineId("");
    setMedicineSearch("");
    setQuantity("1");
    setPurchasePrice("");
    setExpiry("");
    setError(null);
  };

  const createOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!providerId || cart.length === 0) return;
    setLoading(true);
    setError(null);
    setMessage(null);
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
      setMessage(role === "Colaborador"
        ? "Sugerencia registrada. El administrador debe aprobarla."
        : "Compra registrada. Recíbela para ingresar el stock al Kardex.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const approveOrder = async (id: number) => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await fetchWithAuth(`/compras/${id}/aprobar`, { method: "PATCH" });
      setMessage("Sugerencia aprobada. Ya puede recibirse.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const beginEditSuggestion = (pedido: PurchaseOrder) => {
    setEditingSuggestionId(pedido.id);
    setDraftProviderId(String(pedido.proveedor.id));
    setDraftItems(pedido.detalles.map((detail) => ({
      medicamentoId: detail.medicamentoId,
      cantidad: String(detail.cantidad),
      precioCompra: String(detail.precioCompra),
      fechaVencimiento: detail.fechaVencimiento.slice(0, 10)
    })));
    setNewDraftMedicineId("");
    setNewDraftQuantity("1");
    setNewDraftPrice("");
    setNewDraftExpiry("");
    setError(null);
  };

  const addDraftItem = () => {
    const medicamentoId = Number(newDraftMedicineId);
    const cantidad = Number(newDraftQuantity);
    const precioCompra = Number(newDraftPrice);
    if (!medicines.some((medicine) => medicine.id === medicamentoId)
      || !Number.isInteger(cantidad) || cantidad <= 0
      || newDraftPrice.trim() === ""
      || !Number.isFinite(precioCompra) || precioCompra < 0
      || !newDraftExpiry) {
      setError("Completa los datos del producto que quieres agregar.");
      return;
    }
    setDraftItems((current) => [...current, {
      medicamentoId,
      cantidad: String(cantidad),
      precioCompra: String(precioCompra),
      fechaVencimiento: newDraftExpiry
    }]);
    setNewDraftMedicineId("");
    setNewDraftQuantity("1");
    setNewDraftPrice("");
    setNewDraftExpiry("");
    setError(null);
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
      setError("La sugerencia debe tener proveedor y al menos un producto.");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await fetchWithAuth(`/compras/${id}/sugerencia`, {
        method: "PATCH",
        body: JSON.stringify({
          proveedorId: Number(draftProviderId),
          items: draftItems.map((item) => ({
            medicamentoId: item.medicamentoId,
            cantidad: Number(item.cantidad),
            precioCompra: Number(item.precioCompra),
            fechaVencimiento: new Date(`${item.fechaVencimiento}T12:00:00`).toISOString()
          }))
        })
      });
      setEditingSuggestionId(null);
      setMessage("Sugerencia actualizada.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const cancelSuggestion = async (id: number) => {
    if (!window.confirm("¿Anular esta sugerencia de compra? No se podrá aprobar después.")) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await fetchWithAuth(`/compras/${id}/anular`, { method: "PATCH" });
      if (editingSuggestionId === id) setEditingSuggestionId(null);
      setMessage("Sugerencia anulada.");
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
    setMessage(null);
    try {
      await fetchWithAuth(`/compras/${id}/recibir`, { method: "PATCH" });
      setMessage("Compra recibida. El inventario y el Kardex fueron actualizados.");
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loadKardex = async (id: number) => {
    if (kardex?.compra.id === id) {
      setKardex(null);
      return;
    }
    setKardexLoading(true);
    setError(null);
    try {
      setKardex(await fetchWithAuth(`/compras/${id}/kardex`));
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setKardexLoading(false);
    }
  };

  const totalCompra = cart.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0);

  return (
    <div className="container mt-5">
      <h2>Compras</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}

      <section className="row g-3 mb-4">
        <div className="col-lg-6">
          <article className="card card-body h-100">
            <h3 className="h5">Productos con stock bajo</h3>
            {recommendations.stockBajo.length === 0 ? (
              <p className="text-body-secondary mb-0">No hay productos por debajo del mínimo.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm mb-0">
                  <thead><tr><th>Producto</th><th>Stock</th><th>Sugerido</th></tr></thead>
                  <tbody>{recommendations.stockBajo.map((item) => (
                    <tr key={item.medicamentoId}>
                      <td>{item.medicamento}<div className="small text-body-secondary">{item.categoria}</div></td>
                      <td>{item.stock} / {item.stockMinimo}</td>
                      <td>{item.cantidadSugerida}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </article>
        </div>
        <div className="col-lg-6">
          <article className="card card-body h-100">
            <h3 className="h5">Lotes por vencer en 30 días</h3>
            {recommendations.porVencer.length === 0 ? (
              <p className="text-body-secondary mb-0">No hay lotes próximos a vencer.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm mb-0">
                  <thead><tr><th>Producto / lote</th><th>Cantidad</th><th>Vence</th></tr></thead>
                  <tbody>{recommendations.porVencer.map((item) => (
                    <tr key={`${item.medicamentoId}-${item.lote}`}>
                      <td>{item.medicamento}<div className="small text-body-secondary">{item.lote}</div></td>
                      <td>{item.cantidad}</td>
                      <td>{item.vencimiento ? new Date(item.vencimiento).toLocaleDateString() : ""}<div className="small text-body-secondary">{item.diasRestantes} días</div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </article>
        </div>
      </section>

      <form className="card card-body gap-3 mb-4" onSubmit={(event) => void createOrder(event)}>
        <h3 className="h5">{role === "Colaborador" ? "Sugerir compra" : "Nueva compra"}</h3>
        <label htmlFor="provider" className="form-label">Proveedor</label>
        <select id="provider" className="form-select" value={providerId} onChange={(event) => setProviderId(event.target.value)} required>
          <option value="">Selecciona proveedor</option>
          {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.nombre}</option>)}
        </select>

        <div className="row g-3">
          <div className="col-lg-5">
            <label htmlFor="medicine" className="form-label">Producto (escribe o elige de la lista)</label>
            <input
              id="medicine"
              className="form-control"
              list="purchase-products"
              autoComplete="off"
              placeholder="Buscar por nombre, categoría o ID"
              value={medicineSearch}
              onChange={(event) => {
                const searchValue = event.target.value;
                const match = medicines.find((medicine) =>
                  medicine.nombre.toLocaleLowerCase("es") === searchValue.trim().toLocaleLowerCase("es")
                  || String(medicine.id) === searchValue.trim()
                );
                setMedicineSearch(searchValue);
                setMedicineId(match ? String(match.id) : "");
                setPurchasePrice(match ? String(match.precioVenta * 0.6) : "");
              }}
              aria-describedby="medicine-help"
            />
            <datalist id="purchase-products">
              {medicines.map((medicine) => (
                <option
                  key={medicine.id}
                  value={medicine.nombre}
                  label={`${medicine.categoria} · stock ${medicine.stock} · ID ${medicine.id}`}
                />
              ))}
            </datalist>
            <div id="medicine-help" className="form-text">
              {selectedMedicine ? `Stock actual: ${selectedMedicine.stock}.` : "Selecciona un producto válido de la lista."}
            </div>
          </div>
          <div className="col-md-2">
            <label htmlFor="quantity" className="form-label">Cantidad</label>
            <input id="quantity" className="form-control" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </div>
          <div className="col-md-3">
            <label htmlFor="purchase-price" className="form-label">Precio unitario</label>
            <input id="purchase-price" className="form-control" type="number" min="0" step="0.01" value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} />
          </div>
          <div className="col-md-2">
            <label htmlFor="expiry" className="form-label">Vencimiento</label>
            <input id="expiry" className="form-control" type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
          </div>
        </div>
        <button className="btn btn-outline-primary align-self-start" type="button" disabled={!selectedMedicine} onClick={addToCart}>
          Agregar a la compra
        </button>

        <div className="table-responsive">
          <table className="table align-middle">
            <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Vencimiento</th><th>Subtotal</th><th /></tr></thead>
            <tbody>
              {cart.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-body-secondary">Agrega productos a la compra.</td></tr>
              ) : cart.map((item) => (
                <tr key={item.medicamentoId}>
                  <td>{item.medicine.nombre}</td>
                  <td>{item.cantidad}</td>
                  <td>{currency.format(item.precioCompra)}</td>
                  <td>{new Date(`${item.fechaVencimiento}T12:00:00`).toLocaleDateString()}</td>
                  <td>{currency.format(item.cantidad * item.precioCompra)}</td>
                  <td>
                    <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => setCart((current) => current.filter((row) => row.medicamentoId !== item.medicamentoId))}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th colSpan={4} className="text-end">Total</th><th>{currency.format(totalCompra)}</th><th /></tr></tfoot>
          </table>
        </div>
        <button className="btn btn-primary align-self-start" type="submit" disabled={loading || !providerId || cart.length === 0}>
          {loading ? "Guardando..." : role === "Colaborador" ? "Enviar sugerencia" : "Registrar compra"}
        </button>
      </form>

      {role === "Administrador" && (
        <section className="mb-4" aria-labelledby="purchase-suggestions-title">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h3 id="purchase-suggestions-title" className="h5 mb-1">Sugerencias de compra del vendedor</h3>
              <p className="small text-body-secondary mb-0">Revisa, modifica, aprueba o anula antes de recibir los productos.</p>
            </div>
            <span className="badge text-bg-warning">{pedidos.filter((pedido) => pedido.estado === "SUGERIDO").length} pendientes</span>
          </div>
          <div className="d-grid gap-3">
            {pedidos.filter((pedido) => pedido.estado === "SUGERIDO").map((pedido) => (
              <article className="card card-body" key={pedido.id}>
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                  <div>
                    <strong>{pedido.numero ?? `Sugerencia #${pedido.id}`}</strong>
                    <div>{pedido.proveedor.nombre} · {new Date(pedido.createdAt).toLocaleString()}</div>
                    <div className="small text-body-secondary">
                      Enviada por {pedido.usuario?.nombre ?? "Vendedor"}{pedido.usuario?.username ? ` (@${pedido.usuario.username})` : ""}
                    </div>
                  </div>
                  {editingSuggestionId !== pedido.id && (
                    <div className="d-flex gap-2">
                      <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => beginEditSuggestion(pedido)}>
                        Modificar
                      </button>
                      <button className="btn btn-sm btn-success" type="button" disabled={loading} onClick={() => void approveOrder(pedido.id)}>
                        Aprobar
                      </button>
                      <button className="btn btn-sm btn-outline-danger" type="button" disabled={loading} onClick={() => void cancelSuggestion(pedido.id)}>
                        Anular
                      </button>
                    </div>
                  )}
                </div>

                {editingSuggestionId === pedido.id ? (
                  <form className="mt-3" onSubmit={(event) => {
                    event.preventDefault();
                    void saveSuggestion(pedido.id);
                  }}>
                    <label className="form-label" htmlFor={`suggestion-provider-${pedido.id}`}>Proveedor</label>
                    <select
                      id={`suggestion-provider-${pedido.id}`}
                      className="form-select mb-3"
                      value={draftProviderId}
                      onChange={(event) => setDraftProviderId(event.target.value)}
                    >
                      {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.nombre}</option>)}
                    </select>
                    <div className="table-responsive">
                      <table className="table table-sm align-middle">
                        <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio unitario</th><th>Vencimiento</th><th /></tr></thead>
                        <tbody>{draftItems.map((item, index) => (
                          <tr key={`${pedido.id}-${index}`}>
                            <td>
                              <select
                                className="form-select form-select-sm"
                                aria-label={`Producto de línea ${index + 1}`}
                                value={item.medicamentoId}
                                onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index
                                  ? { ...line, medicamentoId: Number(event.target.value) }
                                  : line))}
                              >
                                {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.nombre}</option>)}
                              </select>
                            </td>
                            <td>
                              <input className="form-control form-control-sm" aria-label={`Cantidad de línea ${index + 1}`} type="number" min="1" step="1" value={item.cantidad} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, cantidad: event.target.value } : line))} />
                            </td>
                            <td>
                              <input className="form-control form-control-sm" aria-label={`Precio de línea ${index + 1}`} type="number" min="0" step="0.01" value={item.precioCompra} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, precioCompra: event.target.value } : line))} />
                            </td>
                            <td>
                              <input className="form-control form-control-sm" aria-label={`Vencimiento de línea ${index + 1}`} type="date" value={item.fechaVencimiento} onChange={(event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, fechaVencimiento: event.target.value } : line))} />
                            </td>
                            <td>
                              <button className="btn btn-sm btn-outline-danger" type="button" aria-label={`Eliminar línea ${index + 1}`} onClick={() => setDraftItems((current) => current.filter((_, lineIndex) => lineIndex !== index))}>
                                Quitar
                              </button>
                            </td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                    <div className="row g-2 align-items-end mb-3">
                      <div className="col-md-5">
                        <label className="form-label" htmlFor={`suggestion-add-product-${pedido.id}`}>Agregar producto</label>
                        <select id={`suggestion-add-product-${pedido.id}`} className="form-select" value={newDraftMedicineId} onChange={(event) => {
                          setNewDraftMedicineId(event.target.value);
                          const medicine = medicines.find((item) => item.id === Number(event.target.value));
                          setNewDraftPrice(medicine ? String(medicine.precioVenta * 0.6) : "");
                        }}>
                          <option value="">Selecciona un producto</option>
                          {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.nombre}</option>)}
                        </select>
                      </div>
                      <div className="col-md-2">
                        <label className="form-label" htmlFor={`suggestion-add-quantity-${pedido.id}`}>Cantidad</label>
                        <input id={`suggestion-add-quantity-${pedido.id}`} className="form-control" type="number" min="1" step="1" value={newDraftQuantity} onChange={(event) => setNewDraftQuantity(event.target.value)} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label" htmlFor={`suggestion-add-price-${pedido.id}`}>Precio</label>
                        <input id={`suggestion-add-price-${pedido.id}`} className="form-control" type="number" min="0" step="0.01" value={newDraftPrice} onChange={(event) => setNewDraftPrice(event.target.value)} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label" htmlFor={`suggestion-add-expiry-${pedido.id}`}>Vencimiento</label>
                        <input id={`suggestion-add-expiry-${pedido.id}`} className="form-control" type="date" value={newDraftExpiry} onChange={(event) => setNewDraftExpiry(event.target.value)} />
                      </div>
                      <div className="col-md-1">
                        <button className="btn btn-outline-primary w-100" type="button" aria-label="Agregar línea" onClick={addDraftItem}>+</button>
                      </div>
                    </div>
                    <div className="d-flex gap-2">
                      <button className="btn btn-primary" type="submit" disabled={loading || draftItems.length === 0}>
                        {loading ? "Guardando..." : "Guardar cambios"}
                      </button>
                      <button className="btn btn-outline-secondary" type="button" onClick={() => setEditingSuggestionId(null)}>Cancelar edición</button>
                    </div>
                  </form>
                ) : (
                  <div className="table-responsive mt-3">
                    <table className="table table-sm mb-0">
                      <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio unitario</th><th>Vencimiento</th><th>Subtotal</th></tr></thead>
                      <tbody>{pedido.detalles.map((detail) => (
                        <tr key={detail.id}>
                          <td>{detail.medicamento.nombre}</td>
                          <td>{detail.cantidad}</td>
                          <td>{currency.format(detail.precioCompra)}</td>
                          <td>{new Date(detail.fechaVencimiento).toLocaleDateString()}</td>
                          <td>{currency.format(detail.cantidad * detail.precioCompra)}</td>
                        </tr>
                      ))}</tbody>
                      <tfoot><tr><th colSpan={4} className="text-end">Total sugerido</th><th>{currency.format(pedido.detalles.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0))}</th></tr></tfoot>
                    </table>
                  </div>
                )}
              </article>
            ))}
            {pedidos.every((pedido) => pedido.estado !== "SUGERIDO") && (
              <p className="text-body-secondary mb-0">No hay sugerencias pendientes de revisión.</p>
            )}
          </div>
        </section>
      )}

      <h3 className="h5">{role === "Administrador" ? "Compras procesadas" : "Compras y sugerencias registradas"}</h3>
      <div className="list-group">
        {pedidos.filter((pedido) => role !== "Administrador" || pedido.estado !== "SUGERIDO").map((pedido) => (
          <article className="list-group-item" key={pedido.id}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <strong>{pedido.numero ?? `Compra #${pedido.id}`}</strong>
                <div>{pedido.proveedor.nombre} · {pedido.estado} · {new Date(pedido.createdAt).toLocaleString()}</div>
                {pedido.usuario && (
                  <div className="small text-body-secondary">Sugerida por {pedido.usuario.nombre} (@{pedido.usuario.username})</div>
                )}
                <div className="small text-body-secondary">{pedido.detalles.length} productos · {currency.format(pedido.detalles.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0))}</div>
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setExpandedOrderId((current) => current === pedido.id ? null : pedido.id)}>
                  {expandedOrderId === pedido.id ? "Ocultar detalle" : "Ver detalle"}
                </button>
                {role === "Administrador" && pedido.estado === "SUGERIDO" && (
                  <button className="btn btn-sm btn-outline-warning" type="button" disabled={loading} onClick={() => void approveOrder(pedido.id)}>
                    Aprobar
                  </button>
                )}
                {(pedido.estado === "PENDIENTE" || pedido.estado === "APROBADO") && role !== "Colaborador" && (
                  <button className="btn btn-sm btn-outline-primary" type="button" disabled={loading} onClick={() => void receiveOrder(pedido.id)}>
                    Recibir
                  </button>
                )}
                {pedido.estado === "RECIBIDO" && (
                  <button className="btn btn-sm btn-outline-success" type="button" disabled={kardexLoading} onClick={() => void loadKardex(pedido.id)}>
                    {kardex?.compra.id === pedido.id ? "Ocultar Kardex" : "Ver Kardex"}
                  </button>
                )}
              </div>
            </div>
            {expandedOrderId === pedido.id && (
              <div className="table-responsive mt-3">
                <table className="table table-sm mb-0">
                  <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Vencimiento</th><th>Subtotal</th></tr></thead>
                  <tbody>{pedido.detalles.map((detail) => (
                    <tr key={detail.id}>
                      <td>{detail.medicamento.nombre}</td>
                      <td>{detail.cantidad}</td>
                      <td>{currency.format(detail.precioCompra)}</td>
                      <td>{new Date(detail.fechaVencimiento).toLocaleDateString()}</td>
                      <td>{currency.format(detail.cantidad * detail.precioCompra)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {kardex?.compra.id === pedido.id && (
              <div className="table-responsive mt-3">
                <h4 className="h6">Kardex de {kardex.compra.numero ?? `compra #${kardex.compra.id}`}</h4>
                <table className="table table-sm mb-0">
                  <thead><tr><th>Fecha</th><th>Producto</th><th>Lote</th><th>Entrada</th><th>Usuario</th></tr></thead>
                  <tbody>{kardex.movimientos.map((movement) => (
                    <tr key={movement.id}>
                      <td>{new Date(movement.fecha).toLocaleString()}</td>
                      <td>{movement.producto}</td>
                      <td>{movement.lote}</td>
                      <td>{movement.entrada}</td>
                      <td>{movement.usuario} (@{movement.username})</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </article>
        ))}
        {pedidos.length === 0 && <div className="list-group-item text-body-secondary">Todavía no hay compras registradas.</div>}
      </div>
    </div>
  );
};
