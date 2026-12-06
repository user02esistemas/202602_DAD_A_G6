import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
export const ComprasPage = () => {
    const [pedidos, setPedidos] = useState([]);
    const [providers, setProviders] = useState([]);
    const [medicines, setMedicines] = useState([]);
    const [providerId, setProviderId] = useState("");
    const [medicineId, setMedicineId] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [purchasePrice, setPurchasePrice] = useState("0.5");
    const [expiry, setExpiry] = useState("");
    const [error, setError] = useState(null);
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
    }, []);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    const createOrder = async (event) => {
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
        try {
            await fetchWithAuth(`/compras/${id}/recibir`, { method: "PATCH" });
            await refresh();
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Compras" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), _jsxs("form", { className: "card card-body gap-3 mb-4", onSubmit: (event) => void createOrder(event), children: [_jsx("h3", { className: "h5", children: "Crear pedido a proveedor" }), _jsx("label", { htmlFor: "provider", className: "form-label", children: "Proveedor" }), _jsxs("select", { id: "provider", className: "form-select", value: providerId, onChange: (event) => setProviderId(event.target.value), required: true, children: [_jsx("option", { value: "", children: "Selecciona proveedor" }), providers.map((provider) => _jsx("option", { value: provider.id, children: provider.nombre }, provider.id))] }), _jsx("label", { htmlFor: "medicine", className: "form-label", children: "Medicamento" }), _jsxs("select", { id: "medicine", className: "form-select", value: medicineId, onChange: (event) => setMedicineId(event.target.value), required: true, children: [_jsx("option", { value: "", children: "Selecciona medicamento" }), medicines.map((medicine) => _jsx("option", { value: medicine.id, children: medicine.nombre }, medicine.id))] }), _jsxs("div", { className: "row g-3", children: [_jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "quantity", className: "form-label", children: "Cantidad" }), _jsx("input", { id: "quantity", className: "form-control", type: "number", min: "1", step: "1", value: quantity, onChange: (event) => setQuantity(event.target.value), required: true })] }), _jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "purchase-price", className: "form-label", children: "Precio de compra (S/)" }), _jsx("input", { id: "purchase-price", className: "form-control", type: "number", min: "0", step: "0.01", value: purchasePrice, onChange: (event) => setPurchasePrice(event.target.value), required: true })] }), _jsxs("div", { className: "col-md-4", children: [_jsx("label", { htmlFor: "expiry", className: "form-label", children: "Vencimiento del lote" }), _jsx("input", { id: "expiry", className: "form-control", type: "date", value: expiry, onChange: (event) => setExpiry(event.target.value), required: true })] })] }), _jsx("button", { className: "btn btn-primary align-self-start", type: "submit", disabled: loading || providers.length === 0 || medicines.length === 0, children: loading ? "Guardando..." : "Crear pedido" })] }), _jsx("h3", { className: "h5", children: "Pedidos" }), _jsx("ul", { className: "list-group", children: pedidos.map((pedido) => (_jsxs("li", { className: "list-group-item d-flex justify-content-between align-items-center", children: [_jsxs("span", { children: ["Pedido #", pedido.id, " \u2014 ", pedido.proveedor.nombre, " \u2014 ", pedido.estado] }), pedido.estado === "PENDIENTE" && (_jsx("button", { className: "btn btn-sm btn-outline-primary", type: "button", disabled: loading, onClick: () => void receiveOrder(pedido.id), children: "Recibir" }))] }, pedido.id))) })] }));
};
