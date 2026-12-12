import { useEffect, useMemo, useState } from "react";
import { IonButton, IonContent, IonHeader, IonPage, IonText, IonTitle, IonToolbar } from "@ionic/react";
import { fetchWithAuth } from "../api";

interface Product {
  id: number;
  nombre: string;
  categoria: string;
  stock: number;
  stockMinimo: number;
  lotes: Array<{ id: number; codigo: string; cantidad: number; vencimiento: string }>;
}

export default function InventarioPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [descending, setDescending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchWithAuth("/inventario/resumen")
      .then(setProducts)
      .catch((requestError: Error) => setError(requestError.message));
  }, []);

  const sorted = useMemo(
    () => [...products].sort((a, b) => descending ? b.stock - a.stock : a.nombre.localeCompare(b.nombre, "es")),
    [products, descending]
  );
  const total = products.reduce((sum, product) => sum + product.stock, 0);

  return (
    <IonPage>
      <IonHeader><IonToolbar color="primary"><IonTitle>Inventario</IonTitle></IonToolbar></IonHeader>
      <IonContent className="ion-padding">
        {error && <IonText color="danger"><p>{error}</p></IonText>}
        <p>{products.length} productos · {total} unidades totales</p>
        <IonButton size="small" fill="outline" onClick={() => setDescending((current) => !current)}>
          Ordenar por {descending ? "nombre" : "cantidad"}
        </IonButton>
        {sorted.map((product) => (
          <article className="mb-3" key={product.id}>
            <strong>{product.nombre}</strong>
            <p>{product.categoria} · Stock {product.stock} · Mínimo {product.stockMinimo}</p>
            <IonButton size="small" fill="outline" onClick={() => setExpandedId((current) => current === product.id ? null : product.id)}>
              {expandedId === product.id ? "Ocultar lotes" : "Ver detalles"}
            </IonButton>
            {expandedId === product.id && product.lotes.map((lote) => (
              <p className="small" key={lote.id}>{lote.codigo}: {lote.cantidad} · vence {new Date(lote.vencimiento).toLocaleDateString()}</p>
            ))}
          </article>
        ))}
      </IonContent>
    </IonPage>
  );
}
