import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";
const today = new Date();
const dateInputValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const defaultEnd = dateInputValue(today);
const defaultStartDate = new Date(today);
defaultStartDate.setDate(defaultStartDate.getDate() - 29);
const defaultStart = dateInputValue(defaultStartDate);
const money = (value) => `S/ ${value.toFixed(2)}`;
const shortDate = (value) => value.slice(0, 10);
function SalesChart({ points }) {
    const width = 760;
    const height = 220;
    const max = Math.max(...points.map((point) => point.total), 1);
    const coordinates = points.map((point, index) => ({
        x: points.length < 2 ? width / 2 : (index / (points.length - 1)) * (width - 20) + 10,
        y: height - 20 - (point.total / max) * (height - 40)
    }));
    const line = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
    const area = coordinates.length ? `10,${height - 20} ${line} ${width - 10},${height - 20}` : "";
    return (_jsxs("div", { className: "report-chart", children: [_jsxs("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Gr\u00E1fico de ventas diarias", children: [_jsx("defs", { children: _jsxs("linearGradient", { id: "sales-area", x1: "0", x2: "0", y1: "0", y2: "1", children: [_jsx("stop", { offset: "0%", stopColor: "#10b981", stopOpacity: ".3" }), _jsx("stop", { offset: "100%", stopColor: "#10b981", stopOpacity: ".02" })] }) }), _jsx("line", { x1: "10", x2: width - 10, y1: height - 20, y2: height - 20, className: "report-axis" }), area && _jsx("polygon", { points: area, fill: "url(#sales-area)" }), line && _jsx("polyline", { points: line, className: "report-line" }), coordinates.filter((_, index) => index % 5 === 0 || index === coordinates.length - 1).map((point, index) => (_jsx("circle", { cx: point.x, cy: point.y, r: "3", className: "report-point" }, `${point.x}-${index}`)))] }), _jsxs("div", { className: "d-flex justify-content-between small text-secondary", children: [_jsx("span", { children: points[0]?.fecha.slice(5) ?? "" }), _jsx("span", { children: points.at(-1)?.fecha.slice(5) ?? "" })] }), !points.some((point) => point.total > 0) && _jsx("p", { className: "text-secondary mb-0", children: "No hay ventas en este per\u00EDodo." })] }));
}
function TopProductsChart({ items }) {
    const top = items.slice(0, 10);
    const max = Math.max(...top.map((item) => item.unidades), 1);
    return (_jsxs("div", { className: "report-bars", children: [top.length === 0 && _jsx("p", { className: "text-secondary mb-0", children: "No hay productos vendidos en este per\u00EDodo." }), top.map((item, index) => (_jsxs("div", { className: "report-bar-row", title: `${item.unidades} unidades`, children: [_jsxs("span", { className: "report-bar-label", children: [index + 1, ". ", item.medicamento] }), _jsx("span", { className: "report-bar-track", children: _jsx("span", { style: { width: `${Math.max((item.unidades / max) * 100, 2)}%` } }) }), _jsx("strong", { children: item.unidades })] }, item.medicamentoId)))] }));
}
export const ReportesPage = () => {
    const [desde, setDesde] = useState(defaultStart);
    const [hasta, setHasta] = useState(defaultEnd);
    const [appliedRange, setAppliedRange] = useState({ desde: defaultStart, hasta: defaultEnd });
    const [pagina, setPagina] = useState(1);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedMedicine, setSelectedMedicine] = useState("");
    const [kardexPage, setKardexPage] = useState(1);
    const [kardex, setKardex] = useState(null);
    const [kardexLoading, setKardexLoading] = useState(false);
    const [kardexError, setKardexError] = useState("");
    const query = useMemo(() => new URLSearchParams({
        desde: appliedRange.desde,
        hasta: appliedRange.hasta,
        pagina: String(pagina)
    }).toString(), [appliedRange, pagina]);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        fetchWithAuth(`/reportes?${query}`)
            .then((data) => {
            if (active) {
                setReport(data);
                setSelectedMedicine((current) => current || String(data.catalogo[0]?.id ?? ""));
            }
        })
            .catch((cause) => {
            if (active)
                setError(cause.message || "No se pudo cargar el reporte.");
        })
            .finally(() => {
            if (active)
                setLoading(false);
        });
        return () => { active = false; };
    }, [query]);
    useEffect(() => {
        if (!selectedMedicine) {
            setKardex(null);
            return;
        }
        let active = true;
        setKardexLoading(true);
        setKardexError("");
        const params = new URLSearchParams({
            medicamentoId: selectedMedicine,
            desde: appliedRange.desde,
            hasta: appliedRange.hasta,
            pagina: String(kardexPage)
        });
        fetchWithAuth(`/reportes/kardex?${params}`)
            .then((data) => {
            if (active)
                setKardex(data);
        })
            .catch((cause) => {
            if (active)
                setKardexError(cause.message || "No se pudo cargar el Kardex.");
        })
            .finally(() => {
            if (active)
                setKardexLoading(false);
        });
        return () => { active = false; };
    }, [selectedMedicine, appliedRange, kardexPage]);
    const applyRange = (event) => {
        event.preventDefault();
        if (!desde || !hasta || desde > hasta) {
            setError("Ingresa un rango de fechas válido.");
            return;
        }
        setPagina(1);
        setKardexPage(1);
        setAppliedRange({ desde, hasta });
    };
    const products = report?.productosMasVendidos;
    const kpis = report?.resumen;
    return (_jsxs("main", { className: "container-fluid report-page py-4 px-3 px-lg-4", children: [_jsxs("header", { className: "d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4", children: [_jsxs("div", { children: [_jsx("p", { className: "report-eyebrow mb-1", children: "FARMACORE \u00B7 AN\u00C1LISIS" }), _jsx("h1", { className: "h2 mb-1", children: "Reportes y movimientos" }), _jsx("p", { className: "text-secondary mb-0", children: "Ventas, productos, vencimientos y reposici\u00F3n de inventario." })] }), _jsxs("form", { className: "report-filters", onSubmit: applyRange, children: [_jsxs("label", { children: ["Desde", _jsx("input", { type: "date", value: desde, onChange: (event) => setDesde(event.target.value) })] }), _jsxs("label", { children: ["Hasta", _jsx("input", { type: "date", value: hasta, onChange: (event) => setHasta(event.target.value) })] }), _jsx("button", { className: "btn btn-success", type: "submit", children: "Aplicar" })] })] }), error && _jsx("div", { className: "alert alert-danger", role: "alert", children: error }), loading && _jsx("div", { className: "alert alert-info", children: "Cargando datos del reporte\u2026" }), !loading && report && (_jsxs(_Fragment, { children: [_jsxs("section", { className: "report-kpis mb-4", "aria-label": "Resumen del per\u00EDodo", children: [_jsxs("article", { children: [_jsx("span", { children: "Ventas" }), _jsx("strong", { children: money(kpis.totalVentas) }), _jsxs("small", { children: [kpis.cantidadVentas, " comprobantes"] })] }), _jsxs("article", { children: [_jsx("span", { children: "Utilidad estimada" }), _jsx("strong", { children: money(kpis.gananciaReal) }), _jsx("small", { children: "Seg\u00FAn costo registrado por lote" })] }), _jsxs("article", { children: [_jsx("span", { children: "Unidades vendidas" }), _jsx("strong", { children: kpis.unidadesVendidas }), _jsx("small", { children: "En el per\u00EDodo seleccionado" })] }), _jsxs("article", { children: [_jsx("span", { children: "Inventario actual" }), _jsx("strong", { children: kpis.unidadesEnInventario }), _jsxs("small", { children: [kpis.medicamentos, " productos \u00B7 ", kpis.pedidosProveedor, " pedidos"] })] })] }), _jsxs("section", { className: "row g-3 mb-4", children: [_jsx("div", { className: "col-12 col-xl-8", children: _jsxs("article", { className: "report-card h-100", children: [_jsxs("div", { className: "d-flex justify-content-between align-items-start gap-2", children: [_jsxs("div", { children: [_jsx("h2", { className: "h5 mb-1", children: "Ventas por d\u00EDa" }), _jsxs("p", { className: "text-secondary small mb-0", children: [appliedRange.desde, " \u2014 ", appliedRange.hasta] })] }), _jsx("strong", { className: "report-card-total", children: money(kpis.totalVentas) })] }), _jsx(SalesChart, { points: report.ventasDiarias })] }) }), _jsx("div", { className: "col-12 col-xl-4", children: _jsxs("article", { className: "report-card h-100", children: [_jsx("h2", { className: "h5 mb-3", children: "M\u00E9todos de pago" }), report.metodosPago.length === 0 ? _jsx("p", { className: "text-secondary", children: "Sin pagos en el per\u00EDodo." }) : (_jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm align-middle mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "M\u00E9todo" }), _jsx("th", { children: "Operaciones" }), _jsx("th", { className: "text-end", children: "Total" })] }) }), _jsx("tbody", { children: report.metodosPago.map((payment) => (_jsxs("tr", { children: [_jsx("td", { children: payment.metodo }), _jsx("td", { children: payment.cantidad }), _jsx("td", { className: "text-end", children: money(payment.total) })] }, payment.metodo))) })] }) }))] }) })] }), _jsxs("section", { className: "row g-3 mb-4", children: [_jsx("div", { className: "col-12 col-xl-5", children: _jsxs("article", { className: "report-card h-100", children: [_jsxs("div", { className: "d-flex justify-content-between align-items-center mb-3", children: [_jsxs("div", { children: [_jsx("h2", { className: "h5 mb-1", children: "M\u00E1s vendidos" }), _jsxs("p", { className: "small text-secondary mb-0", children: ["Top ", products.porPagina, " \u00B7 ", products.total, " productos"] })] }), _jsxs("span", { className: "badge text-bg-success", children: ["P\u00E1gina ", pagina, " / ", products.paginas] })] }), _jsx(TopProductsChart, { items: products.items })] }) }), _jsx("div", { className: "col-12 col-xl-7", children: _jsxs("article", { className: "report-card h-100", children: [_jsxs("div", { className: "d-flex justify-content-between align-items-center mb-3", children: [_jsxs("div", { children: [_jsx("h2", { className: "h5 mb-1", children: "Detalle de productos vendidos" }), _jsx("p", { className: "small text-secondary mb-0", children: "20 resultados por p\u00E1gina" })] }), _jsxs("div", { className: "btn-group btn-group-sm", "aria-label": "Paginaci\u00F3n de productos", children: [_jsx("button", { className: "btn btn-outline-success", type: "button", disabled: pagina <= 1, onClick: () => setPagina((value) => value - 1), children: "Anterior" }), _jsx("button", { className: "btn btn-outline-success", type: "button", disabled: pagina >= products.paginas, onClick: () => setPagina((value) => value + 1), children: "Siguiente" })] })] }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-hover align-middle report-table mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Categor\u00EDa" }), _jsx("th", { children: "Unidades" }), _jsx("th", { children: "Ventas" }), _jsx("th", { className: "text-end", children: "Importe" })] }) }), _jsx("tbody", { children: products.items.map((product) => (_jsxs("tr", { children: [_jsx("td", { children: product.medicamento }), _jsx("td", { children: _jsx("span", { className: "badge text-bg-light", children: product.categoria }) }), _jsx("td", { children: product.unidades }), _jsx("td", { children: product.ventas }), _jsx("td", { className: "text-end", children: money(product.total) })] }, product.medicamentoId))) })] }) }), products.items.length === 0 && _jsx("p", { className: "text-secondary mb-0", children: "No hay productos vendidos en este per\u00EDodo." })] }) })] }), _jsxs("section", { className: "row g-3 mb-4", children: [_jsx("div", { className: "col-12 col-xl-6", children: _jsxs("article", { className: "report-card h-100", children: [_jsxs("h2", { className: "h5 mb-3", children: ["Productos por vencer ", _jsx("span", { className: "badge text-bg-warning", children: report.alertas.porVencer.length })] }), _jsx(AlertLotTable, { lots: report.alertas.porVencer })] }) }), _jsx("div", { className: "col-12 col-xl-6", children: _jsxs("article", { className: "report-card h-100", children: [_jsxs("h2", { className: "h5 mb-3", children: ["Lotes vencidos ", _jsx("span", { className: "badge text-bg-danger", children: report.alertas.vencidos.length })] }), _jsx(AlertLotTable, { lots: report.alertas.vencidos, expired: true })] }) }), _jsx("div", { className: "col-12", children: _jsxs("article", { className: "report-card", children: [_jsx("h2", { className: "h5 mb-1", children: "Reposici\u00F3n sugerida" }), _jsx("p", { className: "small text-secondary", children: "El c\u00E1lculo repone hasta dos veces el stock m\u00EDnimo configurado." }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-hover align-middle report-table mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Categor\u00EDa" }), _jsx("th", { children: "Stock actual" }), _jsx("th", { children: "Stock m\u00EDnimo" }), _jsx("th", { children: "Sugerencia de pedido" })] }) }), _jsx("tbody", { children: report.alertas.stockBajo.map((item) => (_jsxs("tr", { children: [_jsx("td", { children: item.medicamento }), _jsx("td", { children: item.categoria }), _jsx("td", { children: _jsx("span", { className: "badge text-bg-danger", children: item.stock }) }), _jsx("td", { children: item.stockMinimo }), _jsx("td", { children: _jsxs("strong", { children: [item.cantidadSugerida, " unidades"] }) })] }, item.medicamentoId))) })] }) }), report.alertas.stockBajo.length === 0 && _jsx("p", { className: "text-secondary mb-0", children: "No hay productos bajo el m\u00EDnimo." })] }) })] }), _jsxs("section", { className: "report-card mb-4", children: [_jsxs("div", { className: "d-flex flex-column flex-md-row justify-content-between gap-3 mb-3", children: [_jsxs("div", { children: [_jsx("h2", { className: "h5 mb-1", children: "Kardex de inventario" }), _jsx("p", { className: "small text-secondary mb-0", children: "Entradas, salidas y saldo calculado por producto." })] }), _jsxs("label", { className: "report-product-select", children: ["Producto", _jsx("select", { value: selectedMedicine, onChange: (event) => { setSelectedMedicine(event.target.value); setKardexPage(1); }, children: report.catalogo.map((product) => _jsx("option", { value: product.id, children: product.nombre }, product.id)) })] })] }), kardexError && _jsx("div", { className: "alert alert-danger", children: kardexError }), kardexLoading && _jsx("p", { className: "text-secondary", children: "Cargando movimientos\u2026" }), !kardexLoading && kardex && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "d-flex flex-wrap gap-3 mb-3 small", children: [_jsxs("span", { children: [_jsx("strong", { children: kardex.medicamento.nombre }), " \u00B7 ", kardex.medicamento.categoria] }), _jsxs("span", { children: ["Saldo inicial: ", _jsx("strong", { children: kardex.saldoInicial })] }), _jsxs("span", { children: ["Stock actual: ", _jsx("strong", { children: kardex.stockActual })] }), _jsxs("span", { children: [kardex.total, " movimientos"] })] }), _jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-hover align-middle report-table mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Fecha" }), _jsx("th", { children: "Movimiento" }), _jsx("th", { children: "Referencia" }), _jsx("th", { children: "Lote" }), _jsx("th", { children: "Entrada" }), _jsx("th", { children: "Salida" }), _jsx("th", { children: "Saldo" }), _jsx("th", { children: "Usuario" })] }) }), _jsx("tbody", { children: kardex.movimientos.map((movement) => (_jsxs("tr", { children: [_jsx("td", { children: shortDate(movement.fecha) }), _jsx("td", { children: _jsx("span", { className: `badge ${movement.tipo === "ENTRADA" ? "text-bg-success" : "text-bg-secondary"}`, children: movement.tipo }) }), _jsx("td", { children: movement.referencia || "—" }), _jsx("td", { children: movement.lote }), _jsx("td", { children: movement.entrada || "—" }), _jsx("td", { children: movement.salida || "—" }), _jsx("td", { children: _jsx("strong", { children: movement.saldo }) }), _jsx("td", { children: movement.usuario })] }, movement.id))) })] }) }), kardex.total === 0 && _jsx("p", { className: "text-secondary mb-0", children: "Sin movimientos en el per\u00EDodo seleccionado." }), _jsxs("div", { className: "d-flex justify-content-end align-items-center gap-2 mt-3", children: [_jsx("button", { className: "btn btn-sm btn-outline-success", type: "button", disabled: kardexPage <= 1, onClick: () => setKardexPage((value) => value - 1), children: "Anterior" }), _jsxs("span", { className: "small", children: ["P\u00E1gina ", kardexPage, " / ", kardex.paginas] }), _jsx("button", { className: "btn btn-sm btn-outline-success", type: "button", disabled: kardexPage >= kardex.paginas, onClick: () => setKardexPage((value) => value + 1), children: "Siguiente" })] })] }))] })] }))] }));
};
function AlertLotTable({ lots, expired = false }) {
    if (lots.length === 0)
        return _jsx("p", { className: "text-secondary mb-0", children: expired ? "No hay lotes vencidos con stock." : "No hay lotes próximos a vencer en 30 días." });
    return (_jsx("div", { className: "table-responsive", children: _jsxs("table", { className: "table table-sm table-hover align-middle report-table mb-0", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Producto" }), _jsx("th", { children: "Lote" }), _jsx("th", { children: "Unidades" }), _jsx("th", { children: "Vencimiento" }), _jsx("th", { children: "Estado" })] }) }), _jsx("tbody", { children: lots.map((lot) => (_jsxs("tr", { children: [_jsx("td", { children: lot.medicamento }), _jsx("td", { children: lot.lote }), _jsx("td", { children: lot.cantidad }), _jsx("td", { children: shortDate(lot.vence) }), _jsx("td", { children: _jsx("span", { className: `badge ${expired ? "text-bg-danger" : "text-bg-warning"}`, children: expired ? "Vencido" : `${lot.diasRestantes} días` }) })] }, `${lot.medicamentoId}-${lot.lote}`))) })] }) }));
}
