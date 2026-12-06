import { FormEvent, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";

type SalesPoint = { fecha: string; ventas: number; total: number };
type Product = { medicamentoId: number; medicamento: string; categoria: string; unidades: number; ventas: number; total: number };
type AlertProduct = {
  medicamentoId: number;
  medicamento: string;
  categoria: string;
  stock: number;
  stockMinimo: number;
  cantidadSugerida: number;
};
type ExpiringLot = {
  medicamentoId: number;
  medicamento: string;
  categoria: string;
  lote: string;
  cantidad: number;
  vence: string;
  diasRestantes: number;
};
type Report = {
  resumen: {
    cantidadVentas: number;
    totalVentas: number;
    gananciaReal: number;
    unidadesVendidas: number;
    medicamentos: number;
    unidadesEnInventario: number;
    pedidosProveedor: number;
  };
  ventasDiarias: SalesPoint[];
  metodosPago: Array<{ metodo: string; cantidad: number; total: number }>;
  productosMasVendidos: { pagina: number; porPagina: number; total: number; paginas: number; items: Product[] };
  alertas: { vencidos: ExpiringLot[]; porVencer: ExpiringLot[]; stockBajo: AlertProduct[] };
  catalogo: Array<{ id: number; nombre: string; categoria: string }>;
};
type Kardex = {
  medicamento: { id: number; nombre: string; categoria: string };
  saldoInicial: number;
  stockActual: number;
  pagina: number;
  paginas: number;
  total: number;
  movimientos: Array<{
    id: number;
    fecha: string;
    tipo: string;
    referencia: string | null;
    lote: string;
    entrada: number;
    salida: number;
    saldo: number;
    usuario: string;
  }>;
};

const today = new Date();
const dateInputValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const defaultEnd = dateInputValue(today);
const defaultStartDate = new Date(today);
defaultStartDate.setDate(defaultStartDate.getDate() - 29);
const defaultStart = dateInputValue(defaultStartDate);
const money = (value: number) => `S/ ${value.toFixed(2)}`;
const shortDate = (value: string) => value.slice(0, 10);

function SalesChart({ points }: { points: SalesPoint[] }) {
  const width = 760;
  const height = 220;
  const max = Math.max(...points.map((point) => point.total), 1);
  const coordinates = points.map((point, index) => ({
    x: points.length < 2 ? width / 2 : (index / (points.length - 1)) * (width - 20) + 10,
    y: height - 20 - (point.total / max) * (height - 40)
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
  const area = coordinates.length ? `10,${height - 20} ${line} ${width - 10},${height - 20}` : "";

  return (
    <div className="report-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Gráfico de ventas diarias">
        <defs>
          <linearGradient id="sales-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity=".3" />
            <stop offset="100%" stopColor="#10b981" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <line x1="10" x2={width - 10} y1={height - 20} y2={height - 20} className="report-axis" />
        {area && <polygon points={area} fill="url(#sales-area)" />}
        {line && <polyline points={line} className="report-line" />}
        {coordinates.filter((_, index) => index % 5 === 0 || index === coordinates.length - 1).map((point, index) => (
          <circle key={`${point.x}-${index}`} cx={point.x} cy={point.y} r="3" className="report-point" />
        ))}
      </svg>
      <div className="d-flex justify-content-between small text-secondary">
        <span>{points[0]?.fecha.slice(5) ?? ""}</span>
        <span>{points.at(-1)?.fecha.slice(5) ?? ""}</span>
      </div>
      {!points.some((point) => point.total > 0) && <p className="text-secondary mb-0">No hay ventas en este período.</p>}
    </div>
  );
}

function TopProductsChart({ items }: { items: Product[] }) {
  const top = items.slice(0, 10);
  const max = Math.max(...top.map((item) => item.unidades), 1);
  return (
    <div className="report-bars">
      {top.length === 0 && <p className="text-secondary mb-0">No hay productos vendidos en este período.</p>}
      {top.map((item, index) => (
        <div className="report-bar-row" key={item.medicamentoId} title={`${item.unidades} unidades`}>
          <span className="report-bar-label">{index + 1}. {item.medicamento}</span>
          <span className="report-bar-track"><span style={{ width: `${Math.max((item.unidades / max) * 100, 2)}%` }} /></span>
          <strong>{item.unidades}</strong>
        </div>
      ))}
    </div>
  );
}

export const ReportesPage: React.FC = () => {
  const [desde, setDesde] = useState(defaultStart);
  const [hasta, setHasta] = useState(defaultEnd);
  const [appliedRange, setAppliedRange] = useState({ desde: defaultStart, hasta: defaultEnd });
  const [pagina, setPagina] = useState(1);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMedicine, setSelectedMedicine] = useState("");
  const [kardexPage, setKardexPage] = useState(1);
  const [kardex, setKardex] = useState<Kardex | null>(null);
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
      .then((data: Report) => {
        if (active) {
          setReport(data);
          setSelectedMedicine((current) => current || String(data.catalogo[0]?.id ?? ""));
        }
      })
      .catch((cause: Error) => {
        if (active) setError(cause.message || "No se pudo cargar el reporte.");
      })
      .finally(() => {
        if (active) setLoading(false);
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
      .then((data: Kardex) => {
        if (active) setKardex(data);
      })
      .catch((cause: Error) => {
        if (active) setKardexError(cause.message || "No se pudo cargar el Kardex.");
      })
      .finally(() => {
        if (active) setKardexLoading(false);
      });
    return () => { active = false; };
  }, [selectedMedicine, appliedRange, kardexPage]);

  const applyRange = (event: FormEvent<HTMLFormElement>) => {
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

  return (
    <main className="container-fluid report-page py-4 px-3 px-lg-4">
      <header className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
        <div>
          <p className="report-eyebrow mb-1">FARMACORE · ANÁLISIS</p>
          <h1 className="h2 mb-1">Reportes y movimientos</h1>
          <p className="text-secondary mb-0">Ventas, productos, vencimientos y reposición de inventario.</p>
        </div>
        <form className="report-filters" onSubmit={applyRange}>
          <label>Desde<input type="date" value={desde} onChange={(event) => setDesde(event.target.value)} /></label>
          <label>Hasta<input type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} /></label>
          <button className="btn btn-success" type="submit">Aplicar</button>
        </form>
      </header>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading && <div className="alert alert-info">Cargando datos del reporte…</div>}
      {!loading && report && (
        <>
          <section className="report-kpis mb-4" aria-label="Resumen del período">
            <article><span>Ventas</span><strong>{money(kpis!.totalVentas)}</strong><small>{kpis!.cantidadVentas} comprobantes</small></article>
            <article><span>Utilidad estimada</span><strong>{money(kpis!.gananciaReal)}</strong><small>Según costo registrado por lote</small></article>
            <article><span>Unidades vendidas</span><strong>{kpis!.unidadesVendidas}</strong><small>En el período seleccionado</small></article>
            <article><span>Inventario actual</span><strong>{kpis!.unidadesEnInventario}</strong><small>{kpis!.medicamentos} productos · {kpis!.pedidosProveedor} pedidos</small></article>
          </section>

          <section className="row g-3 mb-4">
            <div className="col-12 col-xl-8">
              <article className="report-card h-100">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div><h2 className="h5 mb-1">Ventas por día</h2><p className="text-secondary small mb-0">{appliedRange.desde} — {appliedRange.hasta}</p></div>
                  <strong className="report-card-total">{money(kpis!.totalVentas)}</strong>
                </div>
                <SalesChart points={report.ventasDiarias} />
              </article>
            </div>
            <div className="col-12 col-xl-4">
              <article className="report-card h-100">
                <h2 className="h5 mb-3">Métodos de pago</h2>
                {report.metodosPago.length === 0 ? <p className="text-secondary">Sin pagos en el período.</p> : (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead><tr><th>Método</th><th>Operaciones</th><th className="text-end">Total</th></tr></thead>
                      <tbody>{report.metodosPago.map((payment) => (
                        <tr key={payment.metodo}><td>{payment.metodo}</td><td>{payment.cantidad}</td><td className="text-end">{money(payment.total)}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </article>
            </div>
          </section>

          <section className="row g-3 mb-4">
            <div className="col-12 col-xl-5">
              <article className="report-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div><h2 className="h5 mb-1">Más vendidos</h2><p className="small text-secondary mb-0">Top {products!.porPagina} · {products!.total} productos</p></div>
                  <span className="badge text-bg-success">Página {pagina} / {products!.paginas}</span>
                </div>
                <TopProductsChart items={products!.items} />
              </article>
            </div>
            <div className="col-12 col-xl-7">
              <article className="report-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div><h2 className="h5 mb-1">Detalle de productos vendidos</h2><p className="small text-secondary mb-0">20 resultados por página</p></div>
                  <div className="btn-group btn-group-sm" aria-label="Paginación de productos">
                    <button className="btn btn-outline-success" type="button" disabled={pagina <= 1} onClick={() => setPagina((value) => value - 1)}>Anterior</button>
                    <button className="btn btn-outline-success" type="button" disabled={pagina >= products!.paginas} onClick={() => setPagina((value) => value + 1)}>Siguiente</button>
                  </div>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle report-table mb-0">
                    <thead><tr><th>Producto</th><th>Categoría</th><th>Unidades</th><th>Ventas</th><th className="text-end">Importe</th></tr></thead>
                    <tbody>{products!.items.map((product) => (
                      <tr key={product.medicamentoId}>
                        <td>{product.medicamento}</td><td><span className="badge text-bg-light">{product.categoria}</span></td>
                        <td>{product.unidades}</td><td>{product.ventas}</td><td className="text-end">{money(product.total)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                {products!.items.length === 0 && <p className="text-secondary mb-0">No hay productos vendidos en este período.</p>}
              </article>
            </div>
          </section>

          <section className="row g-3 mb-4">
            <div className="col-12 col-xl-6">
              <article className="report-card h-100">
                <h2 className="h5 mb-3">Productos por vencer <span className="badge text-bg-warning">{report.alertas.porVencer.length}</span></h2>
                <AlertLotTable lots={report.alertas.porVencer} />
              </article>
            </div>
            <div className="col-12 col-xl-6">
              <article className="report-card h-100">
                <h2 className="h5 mb-3">Lotes vencidos <span className="badge text-bg-danger">{report.alertas.vencidos.length}</span></h2>
                <AlertLotTable lots={report.alertas.vencidos} expired />
              </article>
            </div>
            <div className="col-12">
              <article className="report-card">
                <h2 className="h5 mb-1">Reposición sugerida</h2>
                <p className="small text-secondary">El cálculo repone hasta dos veces el stock mínimo configurado.</p>
                <div className="table-responsive">
                  <table className="table table-hover align-middle report-table mb-0">
                    <thead><tr><th>Producto</th><th>Categoría</th><th>Stock actual</th><th>Stock mínimo</th><th>Sugerencia de pedido</th></tr></thead>
                    <tbody>{report.alertas.stockBajo.map((item) => (
                      <tr key={item.medicamentoId}><td>{item.medicamento}</td><td>{item.categoria}</td><td><span className="badge text-bg-danger">{item.stock}</span></td><td>{item.stockMinimo}</td><td><strong>{item.cantidadSugerida} unidades</strong></td></tr>
                    ))}</tbody>
                  </table>
                </div>
                {report.alertas.stockBajo.length === 0 && <p className="text-secondary mb-0">No hay productos bajo el mínimo.</p>}
              </article>
            </div>
          </section>

          <section className="report-card mb-4">
            <div className="d-flex flex-column flex-md-row justify-content-between gap-3 mb-3">
              <div><h2 className="h5 mb-1">Kardex de inventario</h2><p className="small text-secondary mb-0">Entradas, salidas y saldo calculado por producto.</p></div>
              <label className="report-product-select">Producto
                <select value={selectedMedicine} onChange={(event) => { setSelectedMedicine(event.target.value); setKardexPage(1); }}>
                  {report.catalogo.map((product) => <option key={product.id} value={product.id}>{product.nombre}</option>)}
                </select>
              </label>
            </div>
            {kardexError && <div className="alert alert-danger">{kardexError}</div>}
            {kardexLoading && <p className="text-secondary">Cargando movimientos…</p>}
            {!kardexLoading && kardex && (
              <>
                <div className="d-flex flex-wrap gap-3 mb-3 small">
                  <span><strong>{kardex.medicamento.nombre}</strong> · {kardex.medicamento.categoria}</span>
                  <span>Saldo inicial: <strong>{kardex.saldoInicial}</strong></span>
                  <span>Stock actual: <strong>{kardex.stockActual}</strong></span>
                  <span>{kardex.total} movimientos</span>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle report-table mb-0">
                    <thead><tr><th>Fecha</th><th>Movimiento</th><th>Referencia</th><th>Lote</th><th>Entrada</th><th>Salida</th><th>Saldo</th><th>Usuario</th></tr></thead>
                    <tbody>{kardex.movimientos.map((movement) => (
                      <tr key={movement.id}>
                        <td>{shortDate(movement.fecha)}</td>
                        <td><span className={`badge ${movement.tipo === "ENTRADA" ? "text-bg-success" : "text-bg-secondary"}`}>{movement.tipo}</span></td>
                        <td>{movement.referencia || "—"}</td><td>{movement.lote}</td>
                        <td>{movement.entrada || "—"}</td><td>{movement.salida || "—"}</td><td><strong>{movement.saldo}</strong></td><td>{movement.usuario}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                {kardex.total === 0 && <p className="text-secondary mb-0">Sin movimientos en el período seleccionado.</p>}
                <div className="d-flex justify-content-end align-items-center gap-2 mt-3">
                  <button className="btn btn-sm btn-outline-success" type="button" disabled={kardexPage <= 1} onClick={() => setKardexPage((value) => value - 1)}>Anterior</button>
                  <span className="small">Página {kardexPage} / {kardex.paginas}</span>
                  <button className="btn btn-sm btn-outline-success" type="button" disabled={kardexPage >= kardex.paginas} onClick={() => setKardexPage((value) => value + 1)}>Siguiente</button>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
};

function AlertLotTable({ lots, expired = false }: { lots: ExpiringLot[]; expired?: boolean }) {
  if (lots.length === 0) return <p className="text-secondary mb-0">{expired ? "No hay lotes vencidos con stock." : "No hay lotes próximos a vencer en 30 días."}</p>;
  return (
    <div className="table-responsive">
      <table className="table table-sm table-hover align-middle report-table mb-0">
        <thead><tr><th>Producto</th><th>Lote</th><th>Unidades</th><th>Vencimiento</th><th>Estado</th></tr></thead>
        <tbody>{lots.map((lot) => (
          <tr key={`${lot.medicamentoId}-${lot.lote}`}>
            <td>{lot.medicamento}</td><td>{lot.lote}</td><td>{lot.cantidad}</td><td>{shortDate(lot.vence)}</td>
            <td><span className={`badge ${expired ? "text-bg-danger" : "text-bg-warning"}`}>{expired ? "Vencido" : `${lot.diasRestantes} días`}</span></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
