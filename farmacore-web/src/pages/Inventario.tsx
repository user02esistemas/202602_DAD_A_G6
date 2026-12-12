import { Fragment, useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "../api";

interface Lot {
  id: number;
  codigo: string;
  cantidad: number;
  vencimiento: string;
  precioCompra: number;
}

interface Product {
  id: number;
  nombre: string;
  categoria: string;
  precioVenta: number;
  stockMinimo: number;
  stock: number;
  lotes: Lot[];
}

type SortKey = "nombre" | "categoria" | "stock" | "stockMinimo";

export const InventarioPage: React.FC = () => {
  const [items, setItems] = useState<Product[]>([]);
  const [expandedProductId, setExpandedProductId] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("nombre");
  const [sortAscending, setSortAscending] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWithAuth("/inventario/resumen")
      .then(setItems)
      .catch((requestError: Error) => setError(requestError.message));
  }, []);

  const sortedItems = useMemo(() => [...items].sort((a, b) => {
    const left = a[sortKey];
    const right = b[sortKey];
    const comparison = typeof left === "string"
      ? left.localeCompare(String(right), "es")
      : Number(left) - Number(right);
    return sortAscending ? comparison : -comparison;
  }), [items, sortAscending, sortKey]);

  const sortBy = (key: SortKey) => {
    if (sortKey === key) {
      setSortAscending((current) => !current);
    } else {
      setSortKey(key);
      setSortAscending(true);
    }
  };

  const sortIndicator = (key: SortKey) => sortKey === key ? (sortAscending ? " ↑" : " ↓") : "";
  const totalUnits = items.reduce((sum, item) => sum + item.stock, 0);

  return (
    <div className="container mt-5">
      <h2>Inventario</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="alert alert-info">
        <strong>{items.length}</strong> productos · <strong>{totalUnits}</strong> unidades en total, sumando todos los lotes.
      </div>
      <div className="table-responsive">
        <table className="table table-striped align-middle">
          <thead>
            <tr>
              <th><button className="btn btn-link p-0 text-decoration-none" type="button" onClick={() => sortBy("nombre")}>Producto{sortIndicator("nombre")}</button></th>
              <th><button className="btn btn-link p-0 text-decoration-none" type="button" onClick={() => sortBy("categoria")}>Categoría{sortIndicator("categoria")}</button></th>
              <th><button className="btn btn-link p-0 text-decoration-none" type="button" onClick={() => sortBy("stock")}>Cantidad total{sortIndicator("stock")}</button></th>
              <th><button className="btn btn-link p-0 text-decoration-none" type="button" onClick={() => sortBy("stockMinimo")}>Mínimo{sortIndicator("stockMinimo")}</button></th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item) => (
              <Fragment key={item.id}>
                <tr>
                  <td>{item.nombre}</td>
                  <td>{item.categoria}</td>
                  <td><strong>{item.stock}</strong></td>
                  <td>{item.stockMinimo}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      type="button"
                      aria-expanded={expandedProductId === item.id}
                      onClick={() => setExpandedProductId((current) => current === item.id ? null : item.id)}
                    >
                      {expandedProductId === item.id ? "Ocultar lotes" : "Ver detalles"}
                    </button>
                  </td>
                </tr>
                {expandedProductId === item.id && (
                  <tr>
                    <td colSpan={5}>
                      <div className="table-responsive">
                        <table className="table table-sm mb-0">
                          <thead><tr><th>Lote</th><th>Cantidad</th><th>Vencimiento</th><th>Precio compra</th></tr></thead>
                          <tbody>{item.lotes.map((lote) => (
                            <tr key={lote.id}>
                              <td>{lote.codigo}</td>
                              <td>{lote.cantidad}</td>
                              <td>{new Date(lote.vencimiento).toLocaleDateString()}</td>
                              <td>S/ {lote.precioCompra.toFixed(2)}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {sortedItems.length === 0 && (
              <tr><td colSpan={5} className="text-center text-body-secondary">No hay productos en inventario.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
