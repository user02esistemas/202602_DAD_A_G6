import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
export const CajaPage = () => {
    const [caja, setCaja] = useState(null);
    const [montoApertura, setMontoApertura] = useState("0");
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const refresh = useCallback(async () => {
        setError(null);
        try {
            setCaja(await fetchWithAuth("/caja/status"));
        }
        catch (requestError) {
            const message = requestError.message;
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
    const openCaja = async (event) => {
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
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    const closeCaja = async () => {
        if (!caja)
            return;
        setLoading(true);
        setError(null);
        try {
            setSummary(await fetchWithAuth(`/caja/${caja.id}/cerrar`, { method: "POST" }));
            setCaja(null);
        }
        catch (requestError) {
            setError(requestError.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Caja" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), caja ? (_jsxs("section", { className: "card card-body", children: [_jsxs("p", { children: ["Abierta desde ", new Date(caja.openedAt).toLocaleString()] }), _jsxs("p", { children: ["Monto de apertura: S/ ", caja.apertura.toFixed(2)] }), _jsxs("p", { children: ["Ventas desde la apertura: S/ ", caja.totalVentas.toFixed(2), " (", caja.cantidadVentas, " comprobantes)"] }), _jsxs("p", { children: ["Unidades vendidas: ", caja.unidadesVendidas] }), _jsxs("p", { children: ["Ganancia estimada: S/ ", caja.gananciaReal.toFixed(2)] }), _jsx("button", { className: "btn btn-primary align-self-start", onClick: () => void closeCaja(), disabled: loading, children: loading ? "Procesando..." : "Cerrar caja" })] })) : (_jsxs("form", { className: "card card-body gap-3", onSubmit: (event) => void openCaja(event), children: [_jsx("label", { htmlFor: "montoApertura", className: "form-label", children: "Monto inicial (S/)" }), _jsx("input", { id: "montoApertura", className: "form-control", type: "number", min: "0", step: "0.01", value: montoApertura, onChange: (event) => setMontoApertura(event.target.value), required: true }), _jsx("button", { className: "btn btn-primary align-self-start", type: "submit", disabled: loading, children: loading ? "Procesando..." : "Abrir caja" })] })), summary && (_jsxs("section", { className: "alert alert-success mt-3", children: ["Caja cerrada. ", summary.cantidadVentas, " ventas por S/ ", summary.totalVentas.toFixed(2), ";", summary.unidadesVendidas, " unidades vendidas; ganancia: S/ ", summary.gananciaReal.toFixed(2), "."] }))] }));
};
