import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";
import { AuthContext } from "../context/AuthContext";
const currency = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
export const ComprasPage = () => {
    const { role } = useContext(AuthContext);
    const [pedidos, setPedidos] = useState([]);
    const [providers, setProviders] = useState([]);
    const [medicines, setMedicines] = useState([]);
    const [recommendations, setRecommendations] = useState({
        stockBajo: [],
        porVencer: []
    });
    const [providerId, setProviderId] = useState("");
    const [medicineId, setMedicineId] = useState("");
    const [medicineSearch, setMedicineSearch] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [purchasePrice, setPurchasePrice] = useState("");
    const [expiry, setExpiry] = useState("");
    const [cart, setCart] = useState([]);
    const [expandedOrderId, setExpandedOrderId] = useState(null);
    const [kardex, setKardex] = useState(null);
    const [kardexLoading, setKardexLoading] = useState(false);
    const [editingSuggestionId, setEditingSuggestionId] = useState(null);
    const [draftProviderId, setDraftProviderId] = useState("");
    const [draftItems, setDraftItems] = useState([]);
    const [newDraftMedicineId, setNewDraftMedicineId] = useState("");
    const [newDraftQuantity, setNewDraftQuantity] = useState("1");
    const [newDraftPrice, setNewDraftPrice] = useState("");
    const [newDraftExpiry, setNewDraftExpiry] = useState("");
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
    }, []);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    const selectedMedicine = useMemo(() => medicines.find((medicine) => medicine.id === Number(medicineId)), [medicineId, medicines]);
    const addToCart = () => {
        if (!selectedMedicine)
            return;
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
        }
        else {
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
    const createOrder = async (event) => {
        event.preventDefault();
        if (!providerId || cart.length === 0)
            return;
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const approveOrder = async (id) => {
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            await fetchWithAuth(`/compras/${id}/aprobar`, { method: "PATCH" });
            setMessage("Sugerencia aprobada. Ya puede recibirse.");
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const beginEditSuggestion = (pedido) => {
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
    const saveSuggestion = async (id) => {
        if (!draftProviderId || draftItems.length === 0 || draftItems.some((item) => item.cantidad.trim() === ""
            || !Number.isInteger(Number(item.cantidad))
            || Number(item.cantidad) <= 0
            || item.precioCompra.trim() === ""
            || !Number.isFinite(Number(item.precioCompra))
            || Number(item.precioCompra) < 0
            || !/^\d{4}-\d{2}-\d{2}$/.test(item.fechaVencimiento))) {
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const cancelSuggestion = async (id) => {
        if (!window.confirm("¿Anular esta sugerencia de compra? No se podrá aprobar después."))
            return;
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            await fetchWithAuth(`/compras/${id}/anular`, { method: "PATCH" });
            if (editingSuggestionId === id)
                setEditingSuggestionId(null);
            setMessage("Sugerencia anulada.");
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const receiveOrder = async (id) => {
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            await fetchWithAuth(`/compras/${id}/recibir`, { method: "PATCH" });
            setMessage("Compra recibida. El inventario y el Kardex fueron actualizados.");
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const loadKardex = async (id) => {
        if (kardex?.compra.id === id) {
            setKardex(null);
            return;
        }
        setKardexLoading(true);
        setError(null);
        try {
            setKardex(await fetchWithAuth(`/compras/${id}/kardex`));
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setKardexLoading(false);
        }
    };
    const totalCompra = cart.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0);
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Compras" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), message && _jsx("div", { className: "alert alert-success", role: "status", children: message }), _jsxs("section", { className: "row g-3 mb-4", children: [_jsx("div", { className: "col-lg-6", children: _jsxs("article", { className: "card card-body h-100", children: [_jsx("h3", { className: "h5", children: "Productos con stock bajo" }), recommendations.stockBajo.length === 0 ? (_jsx("p", { className: "text-body-secondary mb-0", children: "No hay productos por debajo del m\u00EDnimo." })) : (_jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Stock" }), _jsx("th", { children: "Sugerido" })] }) }), _jsx("tbody", { children: recommendations.stockBajo.map((item) => (_jsxs("tr", { children: [_jsxs("td", { children: [item.medicamento, _jsx("div", { className: "small text-body-secondary", children: item.categoria })] }), _jsxs("td", { children: [item.stock, " / ", item.stockMinimo] }), _jsx("td", { children: item.cantidadSugerida })] }, item.medicamentoId))) })] }) }))] }) }), _jsx("div", { className: "col-lg-6", children: _jsxs("article", { className: "card card-body h-100", children: [_jsx("h3", { className: "h5", children: "Lotes por vencer en 30 d\u00EDas" }), recommendations.porVencer.length === 0 ? (_jsx("p", { className: "text-body-secondary mb-0", children: "No hay lotes pr\u00F3ximos a vencer." })) : (_jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto / lote" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Vence" })] }) }), _jsx("tbody", { children: recommendations.porVencer.map((item) => (_jsxs("tr", { children: [_jsxs("td", { children: [item.medicamento, _jsx("div", { className: "small text-body-secondary", children: item.lote })] }), _jsx("td", { children: item.cantidad }), _jsxs("td", { children: [item.vencimiento ? new Date(item.vencimiento).toLocaleDateString() : "", _jsxs("div", { className: "small text-body-secondary", children: [item.diasRestantes, " d\u00EDas"] })] })] }, `${item.medicamentoId}-${item.lote}`))) })] }) }))] }) })] }), _jsxs("form", { className: "card card-body gap-3 mb-4", onSubmit: (event) => void createOrder(event), children: [_jsx("h3", { className: "h5", children: role === "Colaborador" ? "Sugerir compra" : "Nueva compra" }), _jsx("label", { htmlFor: "provider", className: "form-label", children: "Proveedor" }), _jsxs("select", { id: "provider", className: "form-select", value: providerId, onChange: (event) => setProviderId(event.target.value), required: true, children: [_jsx("option", { value: "", children: "Selecciona proveedor" }), providers.map((provider) => _jsx("option", { value: provider.id, children: provider.nombre }, provider.id))] }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-lg-5", children: [_jsx("label", { htmlFor: "medicine", className: "form-label", children: "Producto (escribe o elige de la lista)" }), _jsx("input", { id: "medicine", className: "form-control", list: "purchase-products", autoComplete: "off", placeholder: "Buscar por nombre, categor\u00EDa o ID", value: medicineSearch, onChange: (event) => {
                                            const searchValue = event.target.value;
                                            const match = medicines.find((medicine) => medicine.nombre.toLocaleLowerCase("es") === searchValue.trim().toLocaleLowerCase("es")
                                                || String(medicine.id) === searchValue.trim());
                                            setMedicineSearch(searchValue);
                                            setMedicineId(match ? String(match.id) : "");
                                            setPurchasePrice(match ? String(match.precioVenta * 0.6) : "");
                                        }, "aria-describedby": "medicine-help" }), _jsx("datalist", { id: "purchase-products", children: medicines.map((medicine) => (_jsx("option", { value: medicine.nombre, label: `${medicine.categoria} · stock ${medicine.stock} · ID ${medicine.id}` }, medicine.id))) }), _jsx("div", { id: "medicine-help", className: "form-text", children: selectedMedicine ? `Stock actual: ${selectedMedicine.stock}.` : "Selecciona un producto válido de la lista." })] }), _jsxs("div", { className: "col-md-2", children: [_jsx("label", { htmlFor: "quantity", className: "form-label", children: "Cantidad" }), _jsx("input", { id: "quantity", className: "form-control", type: "number", min: "1", step: "1", value: quantity, onChange: (event) => setQuantity(event.target.value) })] }), _jsxs("div", { className: "col-md-3", children: [_jsx("label", { htmlFor: "purchase-price", className: "form-label", children: "Precio unitario" }), _jsx("input", { id: "purchase-price", className: "form-control", type: "number", min: "0", step: "0.01", value: purchasePrice, onChange: (event) => setPurchasePrice(event.target.value) })] }), _jsxs("div", { className: "col-md-2", children: [_jsx("label", { htmlFor: "expiry", className: "form-label", children: "Vencimiento" }), _jsx("input", { id: "expiry", className: "form-control", type: "date", value: expiry, onChange: (event) => setExpiry(event.target.value) })] })] }), _jsx("button", { className: "btn btn-outline-primary align-self-start", type: "button", disabled: !selectedMedicine, onClick: addToCart, children: "Agregar a la compra" }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table align-middle", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Precio" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", { children: "Subtotal" }), _jsx("th", {})] }) }), _jsx("tbody", { children: cart.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 6, className: "text-center text-body-secondary", children: "Agrega productos a la compra." }) })) : cart.map((item) => (_jsxs("tr", { children: [_jsx("td", { children: item.medicine.nombre }), _jsx("td", { children: item.cantidad }), _jsx("td", { children: currency.format(item.precioCompra) }), _jsx("td", { children: new Date(`${item.fechaVencimiento}T12:00:00`).toLocaleDateString() }), _jsx("td", { children: currency.format(item.cantidad * item.precioCompra) }), _jsx("td", { children: _jsx("button", { className: "btn btn-sm btn-outline-danger", type: "button", onClick: () => setCart((current) => current.filter((row) => row.medicamentoId !== item.medicamentoId)), children: "Quitar" }) })] }, item.medicamentoId))) }), _jsx("tfoot", { children: _jsxs("tr", { children: [_jsx("th", { colSpan: 4, className: "text-end", children: "Total" }), _jsx("th", { children: currency.format(totalCompra) }), _jsx("th", {})] }) })] }) }), _jsx("button", { className: "btn btn-primary align-self-start", type: "submit", disabled: loading || !providerId || cart.length === 0, children: loading ? "Guardando..." : role === "Colaborador" ? "Enviar sugerencia" : "Registrar compra" })] }), role === "Administrador" && (_jsxs("section", { className: "mb-4", "aria-labelledby": "purchase-suggestions-title", children: [_jsxs("div", { className: "d-flex justify-content-between align-items-center mb-3", children: [_jsxs("div", { children: [_jsx("h3", { id: "purchase-suggestions-title", className: "h5 mb-1", children: "Sugerencias de compra del vendedor" }), _jsx("p", { className: "small text-body-secondary mb-0", children: "Revisa, modifica, aprueba o anula antes de recibir los productos." })] }), _jsxs("span", { className: "badge text-bg-warning", children: [pedidos.filter((pedido) => pedido.estado === "SUGERIDO").length, " pendientes"] })] }), _jsxs("div", { className: "d-grid gap-3", children: [pedidos.filter((pedido) => pedido.estado === "SUGERIDO").map((pedido) => (_jsxs("article", { className: "card card-body", children: [_jsxs("div", { className: "d-flex flex-wrap justify-content-between align-items-start gap-2", children: [_jsxs("div", { children: [_jsx("strong", { children: pedido.numero ?? `Sugerencia #${pedido.id}` }), _jsxs("div", { children: [pedido.proveedor.nombre, " \u00B7 ", new Date(pedido.createdAt).toLocaleString()] }), _jsxs("div", { className: "small text-body-secondary", children: ["Enviada por ", pedido.usuario?.nombre ?? "Vendedor", pedido.usuario?.username ? ` (@${pedido.usuario.username})` : ""] })] }), editingSuggestionId !== pedido.id && (_jsxs("div", { className: "d-flex gap-2", children: [_jsx("button", { className: "btn btn-sm btn-outline-primary", type: "button", onClick: () => beginEditSuggestion(pedido), children: "Modificar" }), _jsx("button", { className: "btn btn-sm btn-success", type: "button", disabled: loading, onClick: () => void approveOrder(pedido.id), children: "Aprobar" }), _jsx("button", { className: "btn btn-sm btn-outline-danger", type: "button", disabled: loading, onClick: () => void cancelSuggestion(pedido.id), children: "Anular" })] }))] }), editingSuggestionId === pedido.id ? (_jsxs("form", { className: "mt-3", onSubmit: (event) => {
                                            event.preventDefault();
                                            void saveSuggestion(pedido.id);
                                        }, children: [_jsx("label", { className: "form-label", htmlFor: `suggestion-provider-${pedido.id}`, children: "Proveedor" }), _jsx("select", { id: `suggestion-provider-${pedido.id}`, className: "form-select mb-3", value: draftProviderId, onChange: (event) => setDraftProviderId(event.target.value), children: providers.map((provider) => _jsx("option", { value: provider.id, children: provider.nombre }, provider.id)) }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm align-middle", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Precio unitario" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", {})] }) }), _jsx("tbody", { children: draftItems.map((item, index) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("select", { className: "form-select form-select-sm", "aria-label": `Producto de línea ${index + 1}`, value: item.medicamentoId, onChange: (event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index
                                                                                ? { ...line, medicamentoId: Number(event.target.value) }
                                                                                : line)), children: medicines.map((medicine) => _jsx("option", { value: medicine.id, children: medicine.nombre }, medicine.id)) }) }), _jsx("td", { children: _jsx("input", { className: "form-control form-control-sm", "aria-label": `Cantidad de línea ${index + 1}`, type: "number", min: "1", step: "1", value: item.cantidad, onChange: (event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, cantidad: event.target.value } : line)) }) }), _jsx("td", { children: _jsx("input", { className: "form-control form-control-sm", "aria-label": `Precio de línea ${index + 1}`, type: "number", min: "0", step: "0.01", value: item.precioCompra, onChange: (event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, precioCompra: event.target.value } : line)) }) }), _jsx("td", { children: _jsx("input", { className: "form-control form-control-sm", "aria-label": `Vencimiento de línea ${index + 1}`, type: "date", value: item.fechaVencimiento, onChange: (event) => setDraftItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, fechaVencimiento: event.target.value } : line)) }) }), _jsx("td", { children: _jsx("button", { className: "btn btn-sm btn-outline-danger", type: "button", "aria-label": `Eliminar línea ${index + 1}`, onClick: () => setDraftItems((current) => current.filter((_, lineIndex) => lineIndex !== index)), children: "Quitar" }) })] }, `${pedido.id}-${index}`))) })] }) }), _jsxs("div", { className: "row g-2 align-items-end mb-3", children: [_jsxs("div", { className: "col-md-5", children: [_jsx("label", { className: "form-label", htmlFor: `suggestion-add-product-${pedido.id}`, children: "Agregar producto" }), _jsxs("select", { id: `suggestion-add-product-${pedido.id}`, className: "form-select", value: newDraftMedicineId, onChange: (event) => {
                                                                    setNewDraftMedicineId(event.target.value);
                                                                    const medicine = medicines.find((item) => item.id === Number(event.target.value));
                                                                    setNewDraftPrice(medicine ? String(medicine.precioVenta * 0.6) : "");
                                                                }, children: [_jsx("option", { value: "", children: "Selecciona un producto" }), medicines.map((medicine) => _jsx("option", { value: medicine.id, children: medicine.nombre }, medicine.id))] })] }), _jsxs("div", { className: "col-md-2", children: [_jsx("label", { className: "form-label", htmlFor: `suggestion-add-quantity-${pedido.id}`, children: "Cantidad" }), _jsx("input", { id: `suggestion-add-quantity-${pedido.id}`, className: "form-control", type: "number", min: "1", step: "1", value: newDraftQuantity, onChange: (event) => setNewDraftQuantity(event.target.value) })] }), _jsxs("div", { className: "col-md-2", children: [_jsx("label", { className: "form-label", htmlFor: `suggestion-add-price-${pedido.id}`, children: "Precio" }), _jsx("input", { id: `suggestion-add-price-${pedido.id}`, className: "form-control", type: "number", min: "0", step: "0.01", value: newDraftPrice, onChange: (event) => setNewDraftPrice(event.target.value) })] }), _jsxs("div", { className: "col-md-2", children: [_jsx("label", { className: "form-label", htmlFor: `suggestion-add-expiry-${pedido.id}`, children: "Vencimiento" }), _jsx("input", { id: `suggestion-add-expiry-${pedido.id}`, className: "form-control", type: "date", value: newDraftExpiry, onChange: (event) => setNewDraftExpiry(event.target.value) })] }), _jsx("div", { className: "col-md-1", children: _jsx("button", { className: "btn btn-outline-primary w-100", type: "button", "aria-label": "Agregar l\u00EDnea", onClick: addDraftItem, children: "+" }) })] }), _jsxs("div", { className: "d-flex gap-2", children: [_jsx("button", { className: "btn btn-primary", type: "submit", disabled: loading || draftItems.length === 0, children: loading ? "Guardando..." : "Guardar cambios" }), _jsx("button", { className: "btn btn-outline-secondary", type: "button", onClick: () => setEditingSuggestionId(null), children: "Cancelar edici\u00F3n" })] })] })) : (_jsx("div", { className: "table-responsive mt-3", children: _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Precio unitario" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", { children: "Subtotal" })] }) }), _jsx("tbody", { children: pedido.detalles.map((detail) => (_jsxs("tr", { children: [_jsx("td", { children: detail.medicamento.nombre }), _jsx("td", { children: detail.cantidad }), _jsx("td", { children: currency.format(detail.precioCompra) }), _jsx("td", { children: new Date(detail.fechaVencimiento).toLocaleDateString() }), _jsx("td", { children: currency.format(detail.cantidad * detail.precioCompra) })] }, detail.id))) }), _jsx("tfoot", { children: _jsxs("tr", { children: [_jsx("th", { colSpan: 4, className: "text-end", children: "Total sugerido" }), _jsx("th", { children: currency.format(pedido.detalles.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0)) })] }) })] }) }))] }, pedido.id))), pedidos.every((pedido) => pedido.estado !== "SUGERIDO") && (_jsx("p", { className: "text-body-secondary mb-0", children: "No hay sugerencias pendientes de revisi\u00F3n." }))] })] })), _jsx("h3", { className: "h5", children: role === "Administrador" ? "Compras procesadas" : "Compras y sugerencias registradas" }), _jsxs("div", { className: "list-group", children: [pedidos.filter((pedido) => role !== "Administrador" || pedido.estado !== "SUGERIDO").map((pedido) => (_jsxs("article", { className: "list-group-item", children: [_jsxs("div", { className: "d-flex flex-wrap justify-content-between align-items-center gap-2", children: [_jsxs("div", { children: [_jsx("strong", { children: pedido.numero ?? `Compra #${pedido.id}` }), _jsxs("div", { children: [pedido.proveedor.nombre, " \u00B7 ", pedido.estado, " \u00B7 ", new Date(pedido.createdAt).toLocaleString()] }), pedido.usuario && (_jsxs("div", { className: "small text-body-secondary", children: ["Sugerida por ", pedido.usuario.nombre, " (@", pedido.usuario.username, ")"] })), _jsxs("div", { className: "small text-body-secondary", children: [pedido.detalles.length, " productos \u00B7 ", currency.format(pedido.detalles.reduce((sum, item) => sum + item.cantidad * item.precioCompra, 0))] })] }), _jsxs("div", { className: "d-flex gap-2", children: [_jsx("button", { className: "btn btn-sm btn-outline-secondary", type: "button", onClick: () => setExpandedOrderId((current) => current === pedido.id ? null : pedido.id), children: expandedOrderId === pedido.id ? "Ocultar detalle" : "Ver detalle" }), role === "Administrador" && pedido.estado === "SUGERIDO" && (_jsx("button", { className: "btn btn-sm btn-outline-warning", type: "button", disabled: loading, onClick: () => void approveOrder(pedido.id), children: "Aprobar" })), (pedido.estado === "PENDIENTE" || pedido.estado === "APROBADO") && role !== "Colaborador" && (_jsx("button", { className: "btn btn-sm btn-outline-primary", type: "button", disabled: loading, onClick: () => void receiveOrder(pedido.id), children: "Recibir" })), pedido.estado === "RECIBIDO" && (_jsx("button", { className: "btn btn-sm btn-outline-success", type: "button", disabled: kardexLoading, onClick: () => void loadKardex(pedido.id), children: kardex?.compra.id === pedido.id ? "Ocultar Kardex" : "Ver Kardex" }))] })] }), expandedOrderId === pedido.id && (_jsx("div", { className: "table-responsive mt-3", children: _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Precio" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", { children: "Subtotal" })] }) }), _jsx("tbody", { children: pedido.detalles.map((detail) => (_jsxs("tr", { children: [_jsx("td", { children: detail.medicamento.nombre }), _jsx("td", { children: detail.cantidad }), _jsx("td", { children: currency.format(detail.precioCompra) }), _jsx("td", { children: new Date(detail.fechaVencimiento).toLocaleDateString() }), _jsx("td", { children: currency.format(detail.cantidad * detail.precioCompra) })] }, detail.id))) })] }) })), kardex?.compra.id === pedido.id && (_jsxs("div", { className: "table-responsive mt-3", children: [_jsxs("h4", { className: "h6", children: ["Kardex de ", kardex.compra.numero ?? `compra #${kardex.compra.id}`] }), _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Fecha" }), _jsx("th", { children: "Producto" }), _jsx("th", { children: "Lote" }), _jsx("th", { children: "Entrada" }), _jsx("th", { children: "Usuario" })] }) }), _jsx("tbody", { children: kardex.movimientos.map((movement) => (_jsxs("tr", { children: [_jsx("td", { children: new Date(movement.fecha).toLocaleString() }), _jsx("td", { children: movement.producto }), _jsx("td", { children: movement.lote }), _jsx("td", { children: movement.entrada }), _jsxs("td", { children: [movement.usuario, " (@", movement.username, ")"] })] }, movement.id))) })] })] }))] }, pedido.id))), pedidos.length === 0 && _jsx("div", { className: "list-group-item text-body-secondary", children: "Todav\u00EDa no hay compras registradas." })] })] }));
};
