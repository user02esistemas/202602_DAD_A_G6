import { useEffect, useState } from "react";
import { fetchWithAuth } from "../api";

export const InventarioPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    fetchWithAuth("/inventario")
      .then(setItems)
      .catch(console.error);
  }, []);

  return (
    <div className="container mt-5">
      <h2>Inventario</h2>
      <table className="table table-striped">
        <thead>
          <tr>
            <th>Producto</th><th>Categoría</th><th>Lote</th><th>Cantidad</th><th>Vencimiento</th>
          </tr>
        </thead>
        <tbody>
          {items.map(i => (
            <tr key={i.id}>
              <td>{i.medicamento}</td>
              <td>{i.categoria}</td>
              <td>{i.lote}</td>
              <td>{i.cantidad}</td>
              <td>{new Date(i.vencimiento).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
