import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";
export const VentasPage = () => {
    const [ventas, setVentas] = useState([]);
    const [lots, setLots] = useState([]);
    const [clients, setClients] = useState([]);
    const [medicamentoId, setMedicamentoId] = useState("");
    const [cantidad, setCantidad] = useState("1");
    const [metodoPago, setMetodoPago] = useState("EFECTIVO");
    const [clienteId, setClienteId] = useState("");
    const [clientName, setClientName] = useState("");
    const [clientDocument, setClientDocument] = useState("");
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
    }, []);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    const medicines = useMemo(() => {
        const now = Date.now();
        const available = new Map();
        for (const lot of lots) {
            if (new Date(lot.vencimiento).getTime() <= now || lot.cantidad <= 0)
                continue;
            const item = available.get(lot.medicamentoId) ?? {
                id: lot.medicamentoId, name: lot.medicamento, stock: 0, price: lot.precioVenta
            };
            item.stock += lot.cantidad;
            available.set(lot.medicamentoId, item);
        }
        return [...available.values()];
    }, [lots]);
    const createSale = async (event) => {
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Ventas" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), message && _jsx("div", { className: "alert alert-success", role: "status", children: message }), _jsxs("section", { className: "card card-body gap-3 mb-4", children: [_jsx("h3", { className: "h5", children: "Registrar cliente" }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "client-name", className: "form-label", children: "Nombre" }), _jsx("input", { id: "client-name", className: "form-control", value: clientName, onChange: (event) => setClientName(event.target.value) })] }), _jsxs("div", { className: "col-md-6", children: [_jsx("label", { htmlFor: "client-document", className: "form-label", children: "Documento" }), _jsx("input", { id: "client-document", className: "form-control", value: clientDocument, onChange: (event) => setClientDocument(event.target.value) })] })] }), _jsx("button", { className: "btn btn-outline-primary align-self-start", type: "button", disabled: loading || clientName.trim().length < 2 || !clientDocument.trim(), onClick: () => void registerClient(), children: "Registrar cliente" })] }), _jsxs("form", { className: "card card-body gap-3 mb-4", onSubmit: (event) => void createSale(event), children: [_jsx("h3", { className: "h5", children: "Registrar venta" }), _jsx("label", { htmlFor: "client", className: "form-label", children: "Cliente (opcional)" }), _jsxs("select", { id: "client", className: "form-select", value: clienteId, onChange: (event) => setClienteId(event.target.value), children: [_jsx("option", { value: "", children: "Venta sin cliente" }), clients.map((client) => (_jsxs("option", { value: client.id, children: [client.nombre, " \u2014 ", client.documento] }, client.id)))] }), _jsx("label", { htmlFor: "medicine", className: "form-label", children: "Medicamento" }), _jsxs("select", { id: "medicine", className: "form-select", value: medicamentoId, onChange: (event) => setMedicamentoId(event.target.value), required: true, children: [_jsx("option", { value: "", children: "Selecciona un medicamento" }), medicines.map((item) => (_jsxs("option", { value: item.id, children: [item.name, " \u2014 stock ", item.stock, " \u2014 S/ ", item.price.toFixed(2)] }, item.id)))] }), _jsx("label", { htmlFor: "quantity", className: "form-label", children: "Cantidad" }), _jsx("input", { id: "quantity", className: "form-control", type: "number", min: "1", step: "1", value: cantidad, onChange: (event) => setCantidad(event.target.value), required: true }), _jsx("label", { htmlFor: "payment", className: "form-label", children: "M\u00E9todo de pago" }), _jsxs("select", { id: "payment", className: "form-select", value: metodoPago, onChange: (event) => setMetodoPago(event.target.value), children: [_jsx("option", { value: "EFECTIVO", children: "Efectivo" }), _jsx("option", { value: "TARJETA", children: "Tarjeta" }), _jsx("option", { value: "TRANSFERENCIA", children: "Transferencia" })] }), _jsx("button", { className: "btn btn-primary align-self-start", type: "submit", disabled: loading || medicines.length === 0, children: loading ? "Registrando..." : "Confirmar venta" })] }), _jsx("h3", { className: "h5", children: "Historial de ventas" }), _jsx("ul", { className: "list-group", children: ventas.map((sale) => (_jsxs("li", { className: "list-group-item", children: ["Venta #", sale.id, " \u2014 S/ ", sale.total.toFixed(2), " \u2014 ", sale.metodoPago, " \u2014 ", new Date(sale.createdAt).toLocaleString()] }, sale.id))) })] }));
};
