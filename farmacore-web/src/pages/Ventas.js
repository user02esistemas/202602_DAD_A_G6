import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState, } from "react";
import { Modal } from "react-bootstrap";
import { fetchWithAuth } from "../api";
import { useNavigate } from "react-router-dom";
const currency = new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
});
function ageOnDate(dateOfBirth, at = new Date()) {
    if (!dateOfBirth)
        return null;
    const [birthYear, birthMonth, birthDay] = dateOfBirth
        .slice(0, 10)
        .split("-")
        .map(Number);
    if (!birthYear || !birthMonth || !birthDay)
        return null;
    const dateParts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Lima",
        year: "numeric",
        month: "numeric",
        day: "numeric",
    }).formatToParts(at);
    const part = (type) => Number(dateParts.find((item) => item.type === type)?.value);
    let age = part("year") - birthYear;
    if (part("month") < birthMonth ||
        (part("month") === birthMonth && part("day") < birthDay))
        age -= 1;
    return age;
}
function currentDateInPeru() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Lima",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
}
export const VentasPage = () => {
    const [ventas, setVentas] = useState([]);
    const [medicines, setMedicines] = useState([]);
    const [hasMoreMedicines, setHasMoreMedicines] = useState(false);
    const [catalogReload, setCatalogReload] = useState(0);
    const [clients, setClients] = useState([]);
    const [hasMoreClients, setHasMoreClients] = useState(false);
    const [promotionRules, setPromotionRules] = useState(null);
    const [medicamentoId, setMedicamentoId] = useState("");
    const [productSearch, setProductSearch] = useState("");
    const [cantidad, setCantidad] = useState("1");
    const [metodoPago, setMetodoPago] = useState("EFECTIVO");
    const [tipoComprobante, setTipoComprobante] = useState("BOLETA");
    const [selectedClient, setSelectedClient] = useState(null);
    const [clientSearch, setClientSearch] = useState("");
    const [clientName, setClientName] = useState("");
    const [clientDocument, setClientDocument] = useState("");
    const [clientPhone, setClientPhone] = useState("");
    const [clientEmail, setClientEmail] = useState("");
    const [clientBirthDate, setClientBirthDate] = useState("");
    const [editingClientId, setEditingClientId] = useState(null);
    const [cart, setCart] = useState([]);
    const [receipt, setReceipt] = useState(null);
    const [printRequested, setPrintRequested] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [loading, setLoading] = useState(false);
    const [retryingSaleId, setRetryingSaleId] = useState(null);
    const [caja, setCaja] = useState(null);
    const [showCajaModal, setShowCajaModal] = useState(false);
    const saleRequestRef = useRef(null);
    const navigate = useNavigate();
    const [cajaChecked, setCajaChecked] = useState(false);
    const [duplicateDocModal, setDuplicateDocModal] = useState(null);
    const refresh = useCallback(async () => {
        try {
            const [salesData, promotionData, cajaData] = await Promise.all([
                fetchWithAuth("/ventas"),
                fetchWithAuth("/ventas/promociones"),
                fetchWithAuth("/caja/status").catch((requestError) => {
                    if (requestError.message.includes("API error: 404"))
                        return null;
                    throw requestError;
                }),
            ]);
            setVentas(salesData);
            setPromotionRules(promotionData);
            setCaja(cajaData);
            setShowCajaModal(cajaData === null);
        }
        catch (requestError) {
            setError(requestError.message);
        }
    }, []);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    useEffect(() => {
        const query = clientSearch.trim();
        const controller = new AbortController();
        const timeout = window.setTimeout(async () => {
            try {
                const endpoint = query
                    ? `/clientes/buscar?q=${encodeURIComponent(query)}`
                    : "/clientes/buscar";
                const response = (await fetchWithAuth(endpoint, {
                    signal: controller.signal,
                }));
                if (!controller.signal.aborted) {
                    setClients(response.results);
                    setHasMoreClients(response.hasMore);
                }
            }
            catch (requestError) {
                if (!controller.signal.aborted)
                    setError(requestError.message);
            }
        }, query ? 250 : 0);
        return () => {
            window.clearTimeout(timeout);
            controller.abort();
        };
    }, [clientSearch]);
    useEffect(() => {
        const query = productSearch.trim();
        const controller = new AbortController();
        const timeout = window.setTimeout(async () => {
            try {
                const endpoint = query
                    ? `/inventario/buscar?q=${encodeURIComponent(query)}`
                    : "/inventario/buscar";
                const response = (await fetchWithAuth(endpoint, {
                    signal: controller.signal,
                }));
                if (!controller.signal.aborted) {
                    setMedicines(response.results);
                    setHasMoreMedicines(response.hasMore);
                }
            }
            catch (requestError) {
                if (!controller.signal.aborted)
                    setError(requestError.message);
            }
        }, query ? 250 : 0);
        return () => {
            window.clearTimeout(timeout);
            controller.abort();
        };
    }, [catalogReload, productSearch]);
    useEffect(() => {
        if (!printRequested || !receipt)
            return;
        window.print();
        setPrintRequested(false);
    }, [printRequested, receipt]);
    const medicineById = useMemo(() => new Map([
        ...cart.map((item) => [item.medicamentoId, item.medicine]),
        ...medicines.map((item) => [item.id, item]),
    ]), [cart, medicines]);
    const activePromotion = promotionRules?.activePromotions.find((promotion) => promotion.active);
    const selectedClientAge = ageOnDate(selectedClient?.fechaNacimiento);
    const hasInvoiceRuc = /^\d{11}$/.test(selectedClient?.documento?.trim() ?? "");
    const cartSubtotalCents = cart.reduce((total, item) => {
        const medicine = medicineById.get(item.medicamentoId);
        return total + Math.round((medicine?.price ?? 0) * 100) * item.cantidad;
    }, 0);
    const eligiblePromotionSubtotalCents = cart.reduce((total, item) => {
        const medicine = medicineById.get(item.medicamentoId);
        return (total +
            (item.medicamentoId === activePromotion?.productId
                ? 0
                : Math.round((medicine?.price ?? 0) * 100) * item.cantidad));
    }, 0);
    const promotionProductInCart = activePromotion
        ? cart.find((item) => item.medicamentoId === activePromotion.productId)
        : undefined;
    const promotionDiscountCents = activePromotion &&
        promotionProductInCart &&
        eligiblePromotionSubtotalCents >=
            Math.round(activePromotion.minimumOtherProductsSubtotal * 100)
        ? Math.round(((medicineById.get(activePromotion.productId)?.price ?? 0) *
            100 *
            activePromotion.discountPercentage) /
            100)
        : 0;
    const seniorDiscountCents = promotionRules &&
        selectedClientAge !== null &&
        selectedClientAge >= promotionRules.seniorMinimumAge
        ? Math.round(((cartSubtotalCents - promotionDiscountCents) *
            promotionRules.seniorDiscountPercentage) /
            100)
        : 0;
    const discountTotalCents = promotionDiscountCents + seniorDiscountCents;
    const cartTotal = (cartSubtotalCents - discountTotalCents) / 100;
    const receiptItems = useMemo(() => {
        if (!receipt)
            return [];
        const items = new Map();
        for (const detail of receipt.detalles) {
            const current = items.get(detail.medicamentoId) ?? {
                name: detail.medicamento.nombre,
                cantidad: 0,
                subtotal: 0,
            };
            current.cantidad += detail.cantidad;
            current.subtotal += detail.subtotal;
            items.set(detail.medicamentoId, current);
        }
        return [...items.values()];
    }, [receipt]);
    const addToCart = () => {
        const id = Number(medicamentoId);
        const quantity = Number(cantidad);
        const medicine = medicineById.get(id);
        if (!medicine || !Number.isInteger(quantity) || quantity <= 0)
            return;
        const currentQuantity = cart.find((item) => item.medicamentoId === id)?.cantidad ?? 0;
        if (currentQuantity + quantity > medicine.stock) {
            setError(`Stock insuficiente para ${medicine.name}. Disponible: ${medicine.stock}.`);
            return;
        }
        setError(null);
        setCart((current) => {
            const existing = current.find((item) => item.medicamentoId === id);
            if (existing) {
                return current.map((item) => item.medicamentoId === id
                    ? { ...item, cantidad: item.cantidad + quantity, medicine }
                    : item);
            }
            return [...current, { medicamentoId: id, cantidad: quantity, medicine }];
        });
        setMedicamentoId("");
        setCantidad("1");
    };
    const updateCartQuantity = (id, quantity) => {
        const medicine = medicineById.get(id);
        if (!medicine || quantity <= 0 || quantity > medicine.stock)
            return;
        setCart((current) => current.map((item) => item.medicamentoId === id
            ? { ...item, cantidad: quantity, medicine }
            : item));
    };
    const removeFromCart = (id) => {
        setCart((current) => current.filter((item) => item.medicamentoId !== id));
    };
    const createSale = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            const payload = {
                metodoPago,
                tipoComprobante,
                ...(selectedClient ? { clienteId: selectedClient.id } : {}),
                items: cart.map(({ medicamentoId, cantidad }) => ({
                    medicamentoId,
                    cantidad,
                })),
            };
            const fingerprint = JSON.stringify(payload);
            if (saleRequestRef.current?.fingerprint !== fingerprint) {
                saleRequestRef.current = {
                    fingerprint,
                    key: window.crypto.randomUUID(),
                };
            }
            const result = await fetchWithAuth("/ventas", {
                method: "POST",
                headers: { "Idempotency-Key": saleRequestRef.current.key },
                body: JSON.stringify(payload),
            });
            saleRequestRef.current = null;
            setReceipt(result);
            setMessage(result.avisoEmisionPendiente
                ? `${result.tipoComprobante} ${result.numero} registrada por ${currency.format(result.total)}. Emisión local pendiente: ${result.avisoEmisionPendiente}`
                : `${result.tipoComprobante} ${result.numero} registrada por ${currency.format(result.total)}.`);
            setCart([]);
            setMedicamentoId("");
            setCantidad("1");
            setProductSearch("");
            setMetodoPago("EFECTIVO");
            setTipoComprobante("BOLETA");
            setSelectedClient(null);
            setClientSearch("");
            setEditingClientId(null);
            setClientName("");
            setClientDocument("");
            setClientPhone("");
            setClientEmail("");
            setClientBirthDate("");
            setCatalogReload((current) => current + 1);
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const registerClient = async () => {
        const nombreLimpio = clientName.trim();
        const docLimpio = clientDocument.trim();
        const telLimpio = clientPhone.trim();
        const emailLimpio = clientEmail.trim();
        if (nombreLimpio.length < 3 ||
            !/^[a-zA-ZÁÉÍÓÚáéíóúÑñ0-9\s.,&-]+$/.test(nombreLimpio)) {
            setError("Ingresa un nombre o razón social válido (mínimo 3 caracteres).");
            return;
        }
        if (!/^\d{8}$|^\d{11}$/.test(docLimpio)) {
            setError("El documento debe ser un DNI válido de 8 dígitos o un RUC de 11 dígitos.");
            return;
        }
        if (telLimpio && !/^9\d{8}$|^\d{7,9}$/.test(telLimpio)) {
            setError("El teléfono debe tener 9 dígitos (celular en Perú) o entre 7 y 9 dígitos numéricos.");
            return;
        }
        if (emailLimpio && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
            setError("El correo electrónico no tiene un formato válido (ejemplo@dominio.com).");
            return;
        }
        setLoading(true);
        setError(null);
        setMessage(null);
        try {
            const client = await fetchWithAuth(editingClientId ? `/clientes/${editingClientId}` : "/clientes", {
                method: editingClientId ? "PATCH" : "POST",
                body: JSON.stringify({
                    nombre: nombreLimpio,
                    documento: docLimpio,
                    telefono: telLimpio || null,
                    email: emailLimpio || null,
                    fechaNacimiento: clientBirthDate || null,
                }),
            });
            setSelectedClient(client);
            setClients((current) => editingClientId
                ? current.map((item) => (item.id === client.id ? client : item))
                : [client, ...current].slice(0, 20));
            setEditingClientId(null);
            setClientSearch("");
            setClientName("");
            setClientDocument("");
            setClientPhone("");
            setClientEmail("");
            setClientBirthDate("");
            setMessage(editingClientId
                ? `Datos de ${client.nombre} actualizados.`
                : `Cliente ${client.nombre} registrado.`);
        }
        catch (requestError) {
            const msg = requestError.message ?? "";
            if (msg.includes("409") || msg.toLowerCase().includes("ya existe")) {
                setDuplicateDocModal(docLimpio);
            }
            else {
                setError(msg || "No se pudo registrar el cliente.");
            }
        }
        finally {
            setLoading(false);
        }
    };
    const selectReceipt = (sale, print = false) => {
        setReceipt(sale);
        setPrintRequested(print);
    };
    const retryDocumentEmission = async (saleId) => {
        setRetryingSaleId(saleId);
        setError(null);
        try {
            const sale = (await fetchWithAuth(`/ventas/${saleId}/comprobante/reintentar`, { method: "POST" }));
            setReceipt((current) => (current?.id === saleId ? sale : current));
            setVentas((current) => current.map((item) => (item.id === saleId ? sale : item)));
            setMessage(`La emisión local de ${sale.comprobante?.numero ?? `V-${saleId}`} terminó: ${sale.comprobante?.estadoEmision}.`);
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setRetryingSaleId(null);
        }
    };
    return (_jsxs("main", { className: "container mt-5 sales-page", children: [_jsx("h2", { children: "Ventas" }), !caja && (_jsxs("div", { className: "alert alert-warning", role: "alert", children: ["Debes abrir caja antes de registrar una venta.", " ", _jsx("a", { href: "/caja", children: "Ir a Caja" }), "."] })), error && (_jsx("div", { className: "alert alert-danger", role: "alert", children: error })), message && (_jsx("div", { className: "alert alert-success", role: "status", children: message })), _jsxs("section", { className: "card card-body gap-3 mb-4", children: [_jsx("h3", { className: "h5", children: editingClientId ? "Actualizar cliente" : "Registrar cliente" }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "client-name", className: "form-label", children: "Nombre o raz\u00F3n social" }), _jsx("input", { id: "client-name", className: "form-control", autoComplete: "name", value: clientName, onChange: (event) => setClientName(event.target.value) })] }), _jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "client-document", className: "form-label", children: "Documento o RUC" }), _jsx("input", { id: "client-document", className: "form-control", inputMode: "numeric", value: clientDocument, onChange: (event) => setClientDocument(event.target.value) })] }), _jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "client-phone", className: "form-label", children: "Tel\u00E9fono (opcional)" }), _jsx("input", { id: "client-phone", className: "form-control", type: "tel", autoComplete: "tel", value: clientPhone, onChange: (event) => setClientPhone(event.target.value) })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "client-email", className: "form-label", children: "Correo (opcional)" }), _jsx("input", { id: "client-email", className: "form-control", type: "email", autoComplete: "email", value: clientEmail, onChange: (event) => setClientEmail(event.target.value) })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "client-birth-date", className: "form-label", children: "Fecha de nacimiento (opcional)" }), _jsx("input", { id: "client-birth-date", className: "form-control", type: "date", max: currentDateInPeru(), value: clientBirthDate, onChange: (event) => setClientBirthDate(event.target.value) })] })] }), _jsx("p", { className: "form-text mb-0", children: "La fecha de nacimiento se usa para comprobar el descuento de adulto mayor; no es necesaria para registrar una venta." }), _jsx("button", { className: "btn btn-outline-primary align-self-start", type: "button", disabled: loading ||
                            clientName.trim().length < 2 ||
                            !clientDocument.trim() ||
                            (Boolean(clientEmail.trim()) &&
                                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())), onClick: () => void registerClient(), children: editingClientId ? "Guardar cambios" : "Registrar cliente" }), editingClientId !== null && (_jsx("button", { className: "btn btn-link align-self-start p-0", type: "button", onClick: () => {
                            setEditingClientId(null);
                            setClientName("");
                            setClientDocument("");
                            setClientPhone("");
                            setClientEmail("");
                            setClientBirthDate("");
                        }, children: "Cancelar edici\u00F3n" })), _jsxs(Modal, { show: showCajaModal, onHide: () => setShowCajaModal(false), centered: true, children: [_jsx(Modal.Header, { closeButton: true, children: _jsx(Modal.Title, { children: "Debe abrir caja" }) }), _jsx(Modal.Body, { children: "No puedes registrar ventas hasta que abras caja. El monto de apertura se usar\u00E1 para el cierre del turno." }), _jsxs(Modal.Footer, { children: [_jsx("button", { className: "btn btn-outline-secondary", type: "button", onClick: () => setShowCajaModal(false), children: "Cerrar" }), _jsx("a", { className: "btn btn-primary", href: "/caja", children: "Abrir caja" })] })] })] }), _jsxs("form", { className: "card card-body gap-3 mb-4", onSubmit: (event) => void createSale(event), children: [_jsx("h3", { className: "h5", children: "Registrar venta" }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "document-type", className: "form-label", children: "Comprobante" }), _jsxs("select", { id: "document-type", className: "form-select", value: tipoComprobante, onChange: (event) => setTipoComprobante(event.target.value), children: [_jsx("option", { value: "BOLETA", children: "Boleta (predeterminada)" }), _jsx("option", { value: "FACTURA", children: "Factura" })] })] }), _jsxs("div", { className: "col-md-6", children: [_jsxs("label", { htmlFor: "client-search", className: "form-label", children: ["Buscar cliente", " ", tipoComprobante === "FACTURA"
                                                ? "(requerido para factura)"
                                                : "(opcional)"] }), selectedClient ? (_jsxs("div", { className: "selected-client", children: [_jsxs("div", { children: [_jsx("strong", { children: selectedClient.nombre }), _jsx("div", { className: "small text-body-secondary", children: [
                                                            selectedClient.documento,
                                                            selectedClient.telefono,
                                                            selectedClient.email,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" · ") || "Sin documento ni contacto registrado" }), selectedClientAge !== null && (_jsx("div", { className: "small", children: promotionRules &&
                                                            selectedClientAge >= promotionRules.seniorMinimumAge
                                                            ? `Descuento de adulto mayor disponible: ${promotionRules.seniorDiscountPercentage}%.`
                                                            : `Edad registrada: ${selectedClientAge} años.` })), !selectedClient.fechaNacimiento && (_jsx("div", { className: "small text-body-secondary", children: "Sin fecha de nacimiento; no se puede validar el descuento de adulto mayor." }))] }), _jsx("button", { type: "button", className: "btn btn-sm btn-outline-secondary", onClick: () => {
                                                    setSelectedClient(null);
                                                    setClientSearch("");
                                                }, children: "Cambiar" }), _jsx("button", { type: "button", className: "btn btn-sm btn-outline-primary", onClick: () => {
                                                    setEditingClientId(selectedClient.id);
                                                    setClientName(selectedClient.nombre);
                                                    setClientDocument(selectedClient.documento ?? "");
                                                    setClientPhone(selectedClient.telefono ?? "");
                                                    setClientEmail(selectedClient.email ?? "");
                                                    setClientBirthDate(selectedClient.fechaNacimiento?.slice(0, 10) ?? "");
                                                }, children: "Editar datos" })] })) : (_jsxs(_Fragment, { children: [_jsx("input", { id: "client-search", className: "form-control", type: "search", autoComplete: "off", maxLength: 100, placeholder: "Nombre, documento, tel\u00E9fono o correo", value: clientSearch, onChange: (event) => setClientSearch(event.target.value), "aria-describedby": "client-search-help" }), _jsx("div", { id: "client-search-help", className: "form-text", children: clientSearch.trim()
                                                    ? `${clients.length}${hasMoreClients ? "+" : ""} resultado(s)${hasMoreClients ? " · afina la búsqueda para ver más" : ""}.`
                                                    : hasMoreClients
                                                        ? "Venta sin cliente · muestra los primeros 20; escribe para buscar."
                                                        : `Venta sin cliente · ${clients.length} clientes registrados.` }), (clientSearch.trim() ||
                                                clients.length > 0 ||
                                                hasMoreClients) && (_jsxs("div", { className: "product-search-results", "aria-label": "Resultados de clientes", children: [clients.map((client) => (_jsxs("button", { className: "product-search-result", type: "button", onClick: () => {
                                                            setSelectedClient(client);
                                                            setClientSearch("");
                                                        }, children: [_jsx("span", { className: "product-search-result-name", children: client.nombre }), _jsx("span", { className: "product-search-result-meta", children: [client.documento, client.telefono, client.email]
                                                                    .filter(Boolean)
                                                                    .join(" · ") || "Sin documento ni contacto" })] }, client.id))), clientSearch.trim() && clients.length === 0 && (_jsx("p", { className: "product-search-empty mb-0", role: "status", children: "No hay clientes que coincidan con esa b\u00FAsqueda." }))] }))] }))] })] }), tipoComprobante === "FACTURA" && (_jsx("div", { className: hasInvoiceRuc ? "form-text" : "alert alert-warning mb-0", role: hasInvoiceRuc ? undefined : "status", children: hasInvoiceRuc
                            ? "Cliente con RUC registrado."
                            : "Para la factura, selecciona un cliente registrado con RUC de 11 dígitos." })), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-8", children: [_jsx("label", { htmlFor: "product-search", className: "form-label", children: "Buscar producto" }), _jsx("input", { id: "product-search", className: "form-control", type: "search", autoComplete: "off", maxLength: 100, placeholder: "Nombre, c\u00F3digo de lote, categor\u00EDa o ID", value: productSearch, onChange: (event) => {
                                            setProductSearch(event.target.value);
                                            setMedicamentoId("");
                                        }, "aria-describedby": "product-search-help" }), _jsx("div", { id: "product-search-help", className: "form-text", children: productSearch.trim()
                                            ? `${medicines.length}${hasMoreMedicines ? "+" : ""} resultado(s)${hasMoreMedicines ? " · afina la búsqueda para ver más" : ""}.`
                                            : hasMoreMedicines
                                                ? "Mostrando los primeros 20 productos; escribe para buscar en el catálogo."
                                                : `Catálogo disponible: ${medicines.length} productos.` }), _jsxs("div", { className: "product-search-results", "aria-label": "Resultados de productos", children: [medicines.map((item) => {
                                                const inCart = cart.find((cartItem) => cartItem.medicamentoId === item.id)?.cantidad;
                                                return (_jsxs("button", { className: `product-search-result${String(item.id) === medicamentoId ? " is-selected" : ""}`, type: "button", "aria-pressed": String(item.id) === medicamentoId, onClick: () => setMedicamentoId(String(item.id)), children: [_jsx("span", { className: "product-search-result-name", children: item.name }), _jsxs("span", { className: "product-search-result-meta", children: [item.codes.length > 0
                                                                    ? `Lote: ${item.codes.join(", ")}`
                                                                    : `ID: ${item.id}`, " · ", item.category, " · ", "Stock ", item.stock, " · ", currency.format(item.price), inCart !== undefined && ` · En carrito: ${inCart}`] })] }, item.id));
                                            }), medicines.length === 0 && (_jsx("p", { className: "product-search-empty mb-0", role: "status", children: productSearch.trim()
                                                    ? "No encontramos productos con esa búsqueda. Prueba con otro nombre, lote, categoría o ID."
                                                    : "No hay productos disponibles para la venta." }))] })] }), _jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "quantity", className: "form-label", children: "Cantidad" }), _jsx("input", { id: "quantity", className: "form-control", type: "number", min: "1", max: medicamentoId
                                            ? medicineById.get(Number(medicamentoId))?.stock
                                            : undefined, step: "1", value: cantidad, onChange: (event) => setCantidad(event.target.value) }), medicamentoId && medicineById.get(Number(medicamentoId)) && (_jsxs("p", { className: "form-text mb-2", children: ["Seleccionado: ", medicineById.get(Number(medicamentoId))?.name] })), _jsx("button", { className: "btn btn-outline-primary w-100", type: "button", disabled: !medicamentoId, onClick: addToCart, children: "Agregar producto" })] })] }), _jsxs("section", { className: "sales-promotions", "aria-labelledby": "active-promotions-title", children: [_jsx("h4", { id: "active-promotions-title", className: "h6 mb-2", children: "Promociones activas" }), !promotionRules ? (_jsx("p", { className: "text-body-secondary mb-0", role: "status", children: "Cargando promociones\u2026" })) : activePromotion ? (_jsxs("div", { className: "sales-promotion", children: [_jsx("strong", { children: activePromotion.name }), _jsx("p", { className: "mb-1", children: activePromotion.description }), promotionDiscountCents > 0 ? (_jsxs("span", { className: "sales-promotion-status", children: ["Aplicada: ahorras", " ", currency.format(promotionDiscountCents / 100), " en el carrito."] })) : (_jsxs("span", { className: "sales-promotion-status", children: [!activePromotion.productAvailable
                                                ? `${activePromotion.productName} no tiene stock disponible en este momento.`
                                                : activePromotion.productId === null
                                                    ? `Producto promocional no disponible: ${activePromotion.productName}.`
                                                    : `Compra ${currency.format(activePromotion.minimumOtherProductsSubtotal)} en otros productos y agrega ${activePromotion.productName}.`, activePromotion.productAvailable &&
                                                eligiblePromotionSubtotalCents > 0 &&
                                                eligiblePromotionSubtotalCents <
                                                    activePromotion.minimumOtherProductsSubtotal * 100
                                                ? ` Te faltan ${currency.format((activePromotion.minimumOtherProductsSubtotal * 100 - eligiblePromotionSubtotalCents) / 100)}.`
                                                : ""] }))] })) : (_jsx("p", { className: "text-body-secondary mb-0", children: "No hay promociones activas configuradas." })), promotionRules &&
                                selectedClientAge !== null &&
                                selectedClientAge >= promotionRules.seniorMinimumAge && (_jsxs("div", { className: "sales-promotion mt-2", children: [_jsx("strong", { children: seniorDiscountCents > 0
                                            ? "Descuento adulto mayor aplicado"
                                            : "Beneficio de adulto mayor disponible" }), _jsxs("p", { className: "mb-0", children: [promotionRules.seniorDiscountPercentage, "% sobre el total despu\u00E9s de las promociones de productos.", seniorDiscountCents > 0
                                                ? ` Ahorras ${currency.format(seniorDiscountCents / 100)}.`
                                                : ""] })] }))] }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table align-middle", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Precio" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Subtotal" }), _jsx("th", { children: _jsx("span", { className: "visually-hidden", children: "Acciones" }) })] }) }), _jsx("tbody", { children: cart.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 5, className: "text-center text-body-secondary", children: "Agrega uno o m\u00E1s productos a la venta." }) })) : (cart.map((item) => {
                                        const medicine = medicineById.get(item.medicamentoId);
                                        if (!medicine)
                                            return null;
                                        return (_jsxs("tr", { children: [_jsxs("td", { children: [medicine.name, _jsxs("div", { className: "small text-body-secondary", children: ["Disponible: ", medicine.stock] })] }), _jsx("td", { children: currency.format(medicine.price) }), _jsx("td", { children: _jsxs("div", { className: "d-flex align-items-center gap-2", children: [_jsx("button", { className: "btn btn-sm btn-outline-secondary", type: "button", "aria-label": `Quitar una unidad de ${medicine.name}`, disabled: item.cantidad <= 1, onClick: () => updateCartQuantity(item.medicamentoId, item.cantidad - 1), children: "\u2212" }), _jsx("span", { children: item.cantidad }), _jsx("button", { className: "btn btn-sm btn-outline-secondary", type: "button", "aria-label": `Agregar una unidad de ${medicine.name}`, disabled: item.cantidad >= medicine.stock, onClick: () => updateCartQuantity(item.medicamentoId, item.cantidad + 1), children: "+" })] }) }), _jsx("td", { children: currency.format(medicine.price * item.cantidad) }), _jsx("td", { children: _jsx("button", { className: "btn btn-sm btn-outline-danger", type: "button", onClick: () => removeFromCart(item.medicamentoId), children: "Quitar" }) })] }, item.medicamentoId));
                                    })) }), _jsxs("tfoot", { children: [_jsxs("tr", { children: [_jsx("th", { colSpan: 3, className: "text-end", children: "Subtotal" }), _jsx("th", { children: currency.format(cartSubtotalCents / 100) }), _jsx("th", {})] }), promotionDiscountCents > 0 && activePromotion && (_jsxs("tr", { children: [_jsx("td", { colSpan: 3, className: "text-end", children: activePromotion.name }), _jsxs("td", { children: ["\u2212", currency.format(promotionDiscountCents / 100)] }), _jsx("td", {})] })), seniorDiscountCents > 0 && promotionRules && (_jsxs("tr", { children: [_jsxs("td", { colSpan: 3, className: "text-end", children: ["Adulto mayor (", promotionRules.seniorDiscountPercentage, "%)"] }), _jsxs("td", { children: ["\u2212", currency.format(seniorDiscountCents / 100)] }), _jsx("td", {})] })), _jsxs("tr", { children: [_jsx("th", { colSpan: 3, className: "text-end", children: "Total" }), _jsx("th", { children: currency.format(cartTotal) }), _jsx("th", {})] })] })] }) }), _jsxs("div", { className: "row g-3 align-items-end", children: [_jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "payment", className: "form-label", children: "M\u00E9todo de pago" }), _jsxs("select", { id: "payment", className: "form-select", value: metodoPago, onChange: (event) => setMetodoPago(event.target.value), children: [_jsx("option", { value: "EFECTIVO", children: "Efectivo" }), _jsx("option", { value: "TARJETA", children: "Tarjeta" }), _jsx("option", { value: "TRANSFERENCIA", children: "Transferencia" })] })] }), _jsx("div", { className: "col-md-6 d-flex justify-content-md-end", children: _jsx("button", { className: "btn btn-primary", type: "submit", disabled: !caja ||
                                        !promotionRules ||
                                        loading ||
                                        cart.length === 0 ||
                                        medicines.length === 0 ||
                                        (tipoComprobante === "FACTURA" && !hasInvoiceRuc), children: loading
                                        ? "Registrando..."
                                        : `Confirmar ${tipoComprobante.toLowerCase()}` }) })] })] }), receipt && (_jsxs("section", { className: "card card-body mb-4 sale-receipt", "aria-label": "Comprobante de venta", children: [_jsxs("div", { className: "d-flex flex-wrap justify-content-between align-items-start gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "mb-1 text-body-secondary", children: receipt.comprobante?.tipo ?? "BOLETA" }), _jsx("h3", { className: "h5", children: receipt.comprobante?.numero ?? `V-${receipt.id}` }), _jsxs("p", { className: "small mb-1", children: ["Estado API local:", " ", receipt.comprobante?.estadoEmision ?? "PENDIENTE"] }), receipt.comprobante?.codigoVerificacion && (_jsxs("p", { className: "small text-break mb-1", children: ["Verificaci\u00F3n de prueba:", " ", receipt.comprobante.codigoVerificacion] })), receipt.comprobante?.mensajeEmision && (_jsx("p", { className: "small text-body-secondary mb-1", children: receipt.comprobante.mensajeEmision })), _jsx("p", { className: "mb-1", children: new Date(receipt.createdAt).toLocaleString() }), _jsxs("p", { className: "mb-0", children: ["Cliente: ", receipt.cliente?.nombre ?? "Cliente ocasional"] }), receipt.cliente?.documento && (_jsxs("p", { className: "mb-0", children: ["Documento: ", receipt.cliente.documento] }))] }), _jsxs("div", { className: "d-flex flex-wrap gap-2 sale-receipt-actions", children: [receipt.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (_jsx("button", { className: "btn btn-outline-warning", type: "button", disabled: retryingSaleId === receipt.id, onClick: () => void retryDocumentEmission(receipt.id), children: retryingSaleId === receipt.id
                                            ? "Reintentando..."
                                            : "Reintentar emisión local" })), _jsx("button", { className: "btn btn-outline-primary", type: "button", onClick: () => window.print(), children: "Imprimir comprobante" })] })] }), _jsx("div", { className: "table-responsive mt-3", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Subtotal" })] }) }), _jsx("tbody", { children: receiptItems.map((item) => (_jsxs("tr", { children: [_jsx("td", { children: item.name }), _jsx("td", { children: item.cantidad }), _jsx("td", { children: currency.format(item.subtotal) })] }, item.name))) }), _jsx("tfoot", { children: _jsxs("tr", { children: [_jsxs("th", { colSpan: 2, className: "text-end", children: ["Total (", receipt.metodoPago, ")"] }), _jsx("th", { children: currency.format(receipt.total) })] }) })] }) }), receipt.subtotalBruto !== null &&
                        receipt.subtotalBruto !== undefined &&
                        receipt.descuentoTotal !== null &&
                        receipt.descuentoTotal > 0 && (_jsxs("div", { className: "sale-receipt-discounts", children: [_jsxs("p", { className: "mb-1", children: ["Subtotal: ", currency.format(receipt.subtotalBruto)] }), _jsxs("p", { className: "mb-1", children: ["Descuentos: \u2212", currency.format(receipt.descuentoTotal)] }), receipt.promocionesAplicadas && (_jsxs("p", { className: "mb-0", children: ["Aplicados: ", receipt.promocionesAplicadas] }))] })), _jsx("p", { className: "small text-body-secondary mb-0", children: "Documento interno de FarmaCore. No es un comprobante electr\u00F3nico autorizado por SUNAT." })] })), _jsxs("section", { children: [_jsx("h3", { className: "h5", children: "Historial de ventas" }), _jsxs("div", { className: "list-group", children: [ventas.map((sale) => (_jsx("article", { className: "list-group-item", children: _jsxs("div", { className: "d-flex flex-wrap justify-content-between align-items-center gap-2", children: [_jsxs("div", { children: [_jsxs("strong", { children: [sale.comprobante?.tipo ?? "Venta", " ", sale.comprobante?.numero ?? `#${sale.id}`] }), _jsxs("div", { children: [currency.format(sale.total), " \u2014 ", sale.metodoPago, " \u2014", " ", new Date(sale.createdAt).toLocaleString()] }), sale.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (_jsxs("div", { className: "small text-warning-emphasis", children: ["Documento local pendiente:", " ", sale.comprobante?.mensajeEmision ??
                                                            "sin respuesta del simulador"] })), sale.descuentoTotal !== null && sale.descuentoTotal > 0 && (_jsxs("div", { className: "small text-success", children: ["Descuento: ", currency.format(sale.descuentoTotal), sale.promocionesAplicadas
                                                            ? ` · ${sale.promocionesAplicadas}`
                                                            : ""] })), _jsx("div", { className: "small text-body-secondary", children: sale.detalles
                                                        .map((detail) => `${detail.cantidad} × ${detail.medicamento.nombre}`)
                                                        .join(", ") })] }), _jsxs("div", { className: "d-flex gap-2", children: [sale.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (_jsx("button", { className: "btn btn-sm btn-outline-warning", type: "button", disabled: retryingSaleId === sale.id, onClick: () => void retryDocumentEmission(sale.id), children: retryingSaleId === sale.id
                                                        ? "Reintentando..."
                                                        : "Reintentar" })), _jsx("button", { className: "btn btn-sm btn-outline-primary", type: "button", onClick: () => selectReceipt(sale, true), children: "Ver / imprimir" })] })] }) }, sale.id))), ventas.length === 0 && (_jsx("div", { className: "list-group-item text-body-secondary", children: "Todav\u00EDa no hay ventas registradas." }))] })] })] }));
};
