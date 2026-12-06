import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
export const InventarioPage = () => {
    const [items, setItems] = useState([]);
    useEffect(() => {
        fetchWithAuth("/inventario")
            .then(setItems)
            .catch(console.error);
    }, []);
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Inventario" }), _jsxs("table", { className: "table table-striped", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Categor\u00EDa" }), _jsx("th", { children: "Lote" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Vencimiento" })] }) }), _jsx("tbody", { children: items.map(i => (_jsxs("tr", { children: [_jsx("td", { children: i.medicamento }), _jsx("td", { children: i.categoria }), _jsx("td", { children: i.lote }), _jsx("td", { children: i.cantidad }), _jsx("td", { children: new Date(i.vencimiento).toLocaleDateString() })] }, i.id))) })] })] }));
};
