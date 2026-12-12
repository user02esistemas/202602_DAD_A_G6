import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Fragment, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";
export const InventarioPage = () => {
    const [items, setItems] = useState([]);
    const [expandedProductId, setExpandedProductId] = useState(null);
    const [sortKey, setSortKey] = useState("nombre");
    const [sortAscending, setSortAscending] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        fetchWithAuth("/inventario/resumen")
            .then(setItems)
            .catch((requestError) => setError(requestError.message));
    }, []);
    const sortedItems = useMemo(() => [...items].sort((a, b) => {
        const left = a[sortKey];
        const right = b[sortKey];
        const comparison = typeof left === "string"
            ? left.localeCompare(String(right), "es")
            : Number(left) - Number(right);
        return sortAscending ? comparison : -comparison;
    }), [items, sortAscending, sortKey]);
    const sortBy = (key) => {
        if (sortKey === key) {
            setSortAscending((current) => !current);
        }
        else {
            setSortKey(key);
            setSortAscending(true);
        }
    };
    const sortIndicator = (key) => sortKey === key ? (sortAscending ? " ↑" : " ↓") : "";
    const totalUnits = items.reduce((sum, item) => sum + item.stock, 0);
    return (_jsxs("div", { className: "container mt-5", children: [_jsx("h2", { children: "Inventario" }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), _jsxs("div", { className: "alert alert-info", children: [_jsx("strong", { children: items.length }), " productos \u00B7 ", _jsx("strong", { children: totalUnits }), " unidades en total, sumando todos los lotes."] }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-striped align-middle", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: _jsxs("button", { className: "btn btn-link p-0 text-decoration-none", type: "button", onClick: () => sortBy("nombre"), children: ["Producto", sortIndicator("nombre")] }) }), _jsx("th", { children: _jsxs("button", { className: "btn btn-link p-0 text-decoration-none", type: "button", onClick: () => sortBy("categoria"), children: ["Categor\u00EDa", sortIndicator("categoria")] }) }), _jsx("th", { children: _jsxs("button", { className: "btn btn-link p-0 text-decoration-none", type: "button", onClick: () => sortBy("stock"), children: ["Cantidad total", sortIndicator("stock")] }) }), _jsx("th", { children: _jsxs("button", { className: "btn btn-link p-0 text-decoration-none", type: "button", onClick: () => sortBy("stockMinimo"), children: ["M\u00EDnimo", sortIndicator("stockMinimo")] }) }), _jsx("th", { children: "Detalle" })] }) }), _jsxs("tbody", { children: [sortedItems.map((item) => (_jsxs(Fragment, { children: [_jsxs("tr", { children: [_jsx("td", { children: item.nombre }), _jsx("td", { children: item.categoria }), _jsx("td", { children: _jsx("strong", { children: item.stock }) }), _jsx("td", { children: item.stockMinimo }), _jsx("td", { children: _jsx("button", { className: "btn btn-sm btn-outline-primary", type: "button", "aria-expanded": expandedProductId === item.id, onClick: () => setExpandedProductId((current) => current === item.id ? null : item.id), children: expandedProductId === item.id ? "Ocultar lotes" : "Ver detalles" }) })] }), expandedProductId === item.id && (_jsx("tr", { children: _jsx("td", { colSpan: 5, children: _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Lote" }), _jsx("th", { children: "Cantidad" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", { children: "Precio compra" })] }) }), _jsx("tbody", { children: item.lotes.map((lote) => (_jsxs("tr", { children: [_jsx("td", { children: lote.codigo }), _jsx("td", { children: lote.cantidad }), _jsx("td", { children: new Date(lote.vencimiento).toLocaleDateString() }), _jsxs("td", { children: ["S/ ", lote.precioCompra.toFixed(2)] })] }, lote.id))) })] }) }) }) }))] }, item.id))), sortedItems.length === 0 && (_jsx("tr", { children: _jsx("td", { colSpan: 5, className: "text-center text-body-secondary", children: "No hay productos en inventario." }) }))] })] }) })] }));
};
