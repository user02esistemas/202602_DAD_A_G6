import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal } from "react-bootstrap";
import { fetchWithAuth } from "../api";
import { useNavigate } from "react-router-dom";

interface Client {
  id: number;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  email: string | null;
  fechaNacimiento: string | null;
}

interface ReceiptClient {
  id: number;
  nombre: string;
  documento: string | null;
}

interface SaleDetail {
  id: number;
  medicamentoId: number;
  medicamento: { nombre: string };
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

interface Sale {
  id: number;
  total: number;
  subtotalBruto: number | null;
  descuentoTotal: number | null;
  promocionesAplicadas: string | null;
  createdAt: string;
  metodoPago: string;
  detalles: SaleDetail[];
  cliente: ReceiptClient | null;
  comprobante: {
    numero: string;
    tipo: string;
    estadoEmision: string;
    codigoVerificacion: string | null;
    fechaEmision: string | null;
    mensajeEmision: string | null;
  } | null;
}

interface CartItem {
  medicamentoId: number;
  cantidad: number;
  medicine: Medicine;
}

interface Medicine {
  id: number;
  name: string;
  codes: string[];
  category: string;
  stock: number;
  price: number;
}

interface ActivePromotion {
  id: string;
  name: string;
  description: string;
  active: boolean;
  minimumOtherProductsSubtotal: number;
  productId: number | null;
  productAvailable: boolean;
  productName: string;
  discountPercentage: number;
  maximumUnits: number;
}

interface PromotionRules {
  seniorMinimumAge: number;
  seniorDiscountPercentage: number;
  activePromotions: ActivePromotion[];
}

interface ProductSearchResponse {
  results: Medicine[];
  hasMore: boolean;
}

interface CajaStatus {
  id: number;
  apertura: number;
  openedAt: string;
  totalVentas: number;
  cantidadVentas: number;
}

interface ClientSearchResponse {
  results: Client[];
  hasMore: boolean;
}

const currency = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

function ageOnDate(dateOfBirth: string | null | undefined, at = new Date()) {
  if (!dateOfBirth) return null;
  const [birthYear, birthMonth, birthDay] = dateOfBirth
    .slice(0, 10)
    .split("-")
    .map(Number);
  if (!birthYear || !birthMonth || !birthDay) return null;
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(dateParts.find((item) => item.type === type)?.value);
  let age = part("year") - birthYear;
  if (
    part("month") < birthMonth ||
    (part("month") === birthMonth && part("day") < birthDay)
  )
    age -= 1;
  return age;
}

function currentDateInPeru() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export const VentasPage: React.FC = () => {
  const [ventas, setVentas] = useState<Sale[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [hasMoreMedicines, setHasMoreMedicines] = useState(false);
  const [catalogReload, setCatalogReload] = useState(0);
  const [clients, setClients] = useState<Client[]>([]);
  const [hasMoreClients, setHasMoreClients] = useState(false);
  const [promotionRules, setPromotionRules] = useState<PromotionRules | null>(
    null,
  );
  const [medicamentoId, setMedicamentoId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [tipoComprobante, setTipoComprobante] = useState<"BOLETA" | "FACTURA">(
    "BOLETA",
  );
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientSearch, setClientSearch] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientDocument, setClientDocument] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientBirthDate, setClientBirthDate] = useState("");
  const [editingClientId, setEditingClientId] = useState<number | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [printRequested, setPrintRequested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [retryingSaleId, setRetryingSaleId] = useState<number | null>(null);
  const [caja, setCaja] = useState<CajaStatus | null>(null);
  const [showCajaModal, setShowCajaModal] = useState(false);
  const saleRequestRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );
  const navigate = useNavigate();
  const [cajaChecked, setCajaChecked] = useState(false);
  const [duplicateDocModal, setDuplicateDocModal] = useState<string | null>(
    null,
  );

  const refresh = useCallback(async () => {
    try {
      const [salesData, promotionData, cajaData] = await Promise.all([
        fetchWithAuth("/ventas"),
        fetchWithAuth("/ventas/promociones"),
        fetchWithAuth("/caja/status").catch((requestError: Error) => {
          if (requestError.message.includes("API error: 404")) return null;
          throw requestError;
        }),
      ]);
      setVentas(salesData);
      setPromotionRules(promotionData);
      setCaja(cajaData);
      setShowCajaModal(cajaData === null);
    } catch (requestError) {
      setError((requestError as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const query = clientSearch.trim();
    const controller = new AbortController();
    const timeout = window.setTimeout(
      async () => {
        try {
          const endpoint = query
            ? `/clientes/buscar?q=${encodeURIComponent(query)}`
            : "/clientes/buscar";
          const response = (await fetchWithAuth(endpoint, {
            signal: controller.signal,
          })) as ClientSearchResponse;
          if (!controller.signal.aborted) {
            setClients(response.results);
            setHasMoreClients(response.hasMore);
          }
        } catch (requestError) {
          if (!controller.signal.aborted)
            setError((requestError as Error).message);
        }
      },
      query ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [clientSearch]);

  useEffect(() => {
    const query = productSearch.trim();
    const controller = new AbortController();
    const timeout = window.setTimeout(
      async () => {
        try {
          const endpoint = query
            ? `/inventario/buscar?q=${encodeURIComponent(query)}`
            : "/inventario/buscar";
          const response = (await fetchWithAuth(endpoint, {
            signal: controller.signal,
          })) as ProductSearchResponse;
          if (!controller.signal.aborted) {
            setMedicines(response.results);
            setHasMoreMedicines(response.hasMore);
          }
        } catch (requestError) {
          if (!controller.signal.aborted)
            setError((requestError as Error).message);
        }
      },
      query ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [catalogReload, productSearch]);

  useEffect(() => {
    if (!printRequested || !receipt) return;
    window.print();
    setPrintRequested(false);
  }, [printRequested, receipt]);

  const medicineById = useMemo(
    () =>
      new Map([
        ...cart.map((item) => [item.medicamentoId, item.medicine] as const),
        ...medicines.map((item) => [item.id, item] as const),
      ]),
    [cart, medicines],
  );
  const activePromotion = promotionRules?.activePromotions.find(
    (promotion) => promotion.active,
  );
  const selectedClientAge = ageOnDate(selectedClient?.fechaNacimiento);
  const hasInvoiceRuc = /^\d{11}$/.test(
    selectedClient?.documento?.trim() ?? "",
  );
  const cartSubtotalCents = cart.reduce((total, item) => {
    const medicine = medicineById.get(item.medicamentoId);
    return total + Math.round((medicine?.price ?? 0) * 100) * item.cantidad;
  }, 0);
  const eligiblePromotionSubtotalCents = cart.reduce((total, item) => {
    const medicine = medicineById.get(item.medicamentoId);
    return (
      total +
      (item.medicamentoId === activePromotion?.productId
        ? 0
        : Math.round((medicine?.price ?? 0) * 100) * item.cantidad)
    );
  }, 0);
  const promotionProductInCart = activePromotion
    ? cart.find((item) => item.medicamentoId === activePromotion.productId)
    : undefined;
  const promotionDiscountCents =
    activePromotion &&
    promotionProductInCart &&
    eligiblePromotionSubtotalCents >=
      Math.round(activePromotion.minimumOtherProductsSubtotal * 100)
      ? Math.round(
          ((medicineById.get(activePromotion.productId!)?.price ?? 0) *
            100 *
            activePromotion.discountPercentage) /
            100,
        )
      : 0;
  const seniorDiscountCents =
    promotionRules &&
    selectedClientAge !== null &&
    selectedClientAge >= promotionRules.seniorMinimumAge
      ? Math.round(
          ((cartSubtotalCents - promotionDiscountCents) *
            promotionRules.seniorDiscountPercentage) /
            100,
        )
      : 0;
  const discountTotalCents = promotionDiscountCents + seniorDiscountCents;
  const cartTotal = (cartSubtotalCents - discountTotalCents) / 100;

  const receiptItems = useMemo(() => {
    if (!receipt) return [];
    const items = new Map<
      number,
      { name: string; cantidad: number; subtotal: number }
    >();
    for (const detail of receipt.detalles) {
      const current = items.get(detail.medicamentoId) ?? {
        name: detail.medicamento.nombre,
        cantidad: 0,
        subtotal: 0,
      };
      current.cantidad += detail.cantidad;
      current.subtotal += detail.subtotal;
      items.set(detail.medicamentoId, current);
    }
    return [...items.values()];
  }, [receipt]);

  const addToCart = () => {
    const id = Number(medicamentoId);
    const quantity = Number(cantidad);
    const medicine = medicineById.get(id);
    if (!medicine || !Number.isInteger(quantity) || quantity <= 0) return;

    const currentQuantity =
      cart.find((item) => item.medicamentoId === id)?.cantidad ?? 0;
    if (currentQuantity + quantity > medicine.stock) {
      setError(
        `Stock insuficiente para ${medicine.name}. Disponible: ${medicine.stock}.`,
      );
      return;
    }

    setError(null);
    setCart((current) => {
      const existing = current.find((item) => item.medicamentoId === id);
      if (existing) {
        return current.map((item) =>
          item.medicamentoId === id
            ? { ...item, cantidad: item.cantidad + quantity, medicine }
            : item,
        );
      }
      return [...current, { medicamentoId: id, cantidad: quantity, medicine }];
    });
    setMedicamentoId("");
    setCantidad("1");
  };

  const updateCartQuantity = (id: number, quantity: number) => {
    const medicine = medicineById.get(id);
    if (!medicine || quantity <= 0 || quantity > medicine.stock) return;
    setCart((current) =>
      current.map((item) =>
        item.medicamentoId === id
          ? { ...item, cantidad: quantity, medicine }
          : item,
      ),
    );
  };

  const removeFromCart = (id: number) => {
    setCart((current) => current.filter((item) => item.medicamentoId !== id));
  };

  const createSale = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        metodoPago,
        tipoComprobante,
        ...(selectedClient ? { clienteId: selectedClient.id } : {}),
        items: cart.map(({ medicamentoId, cantidad }) => ({
          medicamentoId,
          cantidad,
        })),
      };
      const fingerprint = JSON.stringify(payload);
      if (saleRequestRef.current?.fingerprint !== fingerprint) {
        saleRequestRef.current = {
          fingerprint,
          key: window.crypto.randomUUID(),
        };
      }
      const result = await fetchWithAuth("/ventas", {
        method: "POST",
        headers: { "Idempotency-Key": saleRequestRef.current.key },
        body: JSON.stringify(payload),
      });
      saleRequestRef.current = null;
      setReceipt(result);
      setMessage(
        result.avisoEmisionPendiente
          ? `${result.tipoComprobante} ${result.numero} registrada por ${currency.format(result.total)}. Emisión local pendiente: ${result.avisoEmisionPendiente}`
          : `${result.tipoComprobante} ${result.numero} registrada por ${currency.format(result.total)}.`,
      );
      setCart([]);
      setMedicamentoId("");
      setCantidad("1");
      setProductSearch("");
      setMetodoPago("EFECTIVO");
      setTipoComprobante("BOLETA");
      setSelectedClient(null);
      setClientSearch("");
      setEditingClientId(null);
      setClientName("");
      setClientDocument("");
      setClientPhone("");
      setClientEmail("");
      setClientBirthDate("");
      setCatalogReload((current) => current + 1);
      await refresh();
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const registerClient = async () => {
    const nombreLimpio = clientName.trim();
    const docLimpio = clientDocument.trim();
    const telLimpio = clientPhone.trim();
    const emailLimpio = clientEmail.trim();

    if (
      nombreLimpio.length < 3 ||
      !/^[a-zA-ZÁÉÍÓÚáéíóúÑñ0-9\s.,&-]+$/.test(nombreLimpio)
    ) {
      setError(
        "Ingresa un nombre o razón social válido (mínimo 3 caracteres).",
      );
      return;
    }

    if (!/^\d{8}$|^\d{11}$/.test(docLimpio)) {
      setError(
        "El documento debe ser un DNI válido de 8 dígitos o un RUC de 11 dígitos.",
      );
      return;
    }

    if (telLimpio && !/^9\d{8}$|^\d{7,9}$/.test(telLimpio)) {
      setError(
        "El teléfono debe tener 9 dígitos (celular en Perú) o entre 7 y 9 dígitos numéricos.",
      );
      return;
    }

    if (emailLimpio && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
      setError(
        "El correo electrónico no tiene un formato válido (ejemplo@dominio.com).",
      );
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const client = await fetchWithAuth(
        editingClientId ? `/clientes/${editingClientId}` : "/clientes",
        {
          method: editingClientId ? "PATCH" : "POST",
          body: JSON.stringify({
            nombre: nombreLimpio,
            documento: docLimpio,
            telefono: telLimpio || null,
            email: emailLimpio || null,
            fechaNacimiento: clientBirthDate || null,
          }),
        },
      );
      setSelectedClient(client);
      setClients((current) =>
        editingClientId
          ? current.map((item) => (item.id === client.id ? client : item))
          : [client, ...current].slice(0, 20),
      );
      setEditingClientId(null);
      setClientSearch("");
      setClientName("");
      setClientDocument("");
      setClientPhone("");
      setClientEmail("");
      setClientBirthDate("");
      setMessage(
        editingClientId
          ? `Datos de ${client.nombre} actualizados.`
          : `Cliente ${client.nombre} registrado.`,
      );
    } catch (requestError) {
      const msg = (requestError as Error).message ?? "";
      if (msg.includes("409") || msg.toLowerCase().includes("ya existe")) {
        setDuplicateDocModal(docLimpio);
      } else {
        setError(msg || "No se pudo registrar el cliente.");
      }
    } finally {
      setLoading(false);
    }
  };

  const selectReceipt = (sale: Sale, print = false) => {
    setReceipt(sale);
    setPrintRequested(print);
  };

  const retryDocumentEmission = async (saleId: number) => {
    setRetryingSaleId(saleId);
    setError(null);
    try {
      const sale = (await fetchWithAuth(
        `/ventas/${saleId}/comprobante/reintentar`,
        { method: "POST" },
      )) as Sale;
      setReceipt((current) => (current?.id === saleId ? sale : current));
      setVentas((current) =>
        current.map((item) => (item.id === saleId ? sale : item)),
      );
      setMessage(
        `La emisión local de ${sale.comprobante?.numero ?? `V-${saleId}`} terminó: ${sale.comprobante?.estadoEmision}.`,
      );
    } catch (requestError) {
      setError((requestError as Error).message);
    } finally {
      setRetryingSaleId(null);
    }
  };

  return (
    <main className="container mt-5 sales-page">
      <h2>Ventas</h2>
      {!caja && (
        <div className="alert alert-warning" role="alert">
          Debes abrir caja antes de registrar una venta.{" "}
          <a href="/caja">Ir a Caja</a>.
        </div>
      )}
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      <section className="card card-body gap-3 mb-4">
        <h3 className="h5">
          {editingClientId ? "Actualizar cliente" : "Registrar cliente"}
        </h3>
        <div className="row g-3">
          <div className="col-md-4">
            <label htmlFor="client-name" className="form-label">
              Nombre o razón social
            </label>
            <input
              id="client-name"
              className="form-control"
              autoComplete="name"
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="client-document" className="form-label">
              Documento o RUC
            </label>
            <input
              id="client-document"
              className="form-control"
              inputMode="numeric"
              value={clientDocument}
              onChange={(event) => setClientDocument(event.target.value)}
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="client-phone" className="form-label">
              Teléfono (opcional)
            </label>
            <input
              id="client-phone"
              className="form-control"
              type="tel"
              autoComplete="tel"
              value={clientPhone}
              onChange={(event) => setClientPhone(event.target.value)}
            />
          </div>
          <div className="col-md-6">
            <label htmlFor="client-email" className="form-label">
              Correo (opcional)
            </label>
            <input
              id="client-email"
              className="form-control"
              type="email"
              autoComplete="email"
              value={clientEmail}
              onChange={(event) => setClientEmail(event.target.value)}
            />
          </div>
          <div className="col-md-6">
            <label htmlFor="client-birth-date" className="form-label">
              Fecha de nacimiento (opcional)
            </label>
            <input
              id="client-birth-date"
              className="form-control"
              type="date"
              max={currentDateInPeru()}
              value={clientBirthDate}
              onChange={(event) => setClientBirthDate(event.target.value)}
            />
          </div>
        </div>
        <p className="form-text mb-0">
          La fecha de nacimiento se usa para comprobar el descuento de adulto
          mayor; no es necesaria para registrar una venta.
        </p>
        <button
          className="btn btn-outline-primary align-self-start"
          type="button"
          disabled={
            loading ||
            clientName.trim().length < 2 ||
            !clientDocument.trim() ||
            (Boolean(clientEmail.trim()) &&
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim()))
          }
          onClick={() => void registerClient()}
        >
          {editingClientId ? "Guardar cambios" : "Registrar cliente"}
        </button>
        {editingClientId !== null && (
          <button
            className="btn btn-link align-self-start p-0"
            type="button"
            onClick={() => {
              setEditingClientId(null);
              setClientName("");
              setClientDocument("");
              setClientPhone("");
              setClientEmail("");
              setClientBirthDate("");
            }}
          >
            Cancelar edición
          </button>
        )}

        <Modal
          show={showCajaModal}
          onHide={() => setShowCajaModal(false)}
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>Debe abrir caja</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            No puedes registrar ventas hasta que abras caja. El monto de
            apertura se usará para el cierre del turno.
          </Modal.Body>
          <Modal.Footer>
            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={() => setShowCajaModal(false)}
            >
              Cerrar
            </button>
            <a className="btn btn-primary" href="/caja">
              Abrir caja
            </a>
          </Modal.Footer>
        </Modal>
      </section>

      <form
        className="card card-body gap-3 mb-4"
        onSubmit={(event) => void createSale(event)}
      >
        <h3 className="h5">Registrar venta</h3>
        <div className="row g-3">
          <div className="col-md-6">
            <label htmlFor="document-type" className="form-label">
              Comprobante
            </label>
            <select
              id="document-type"
              className="form-select"
              value={tipoComprobante}
              onChange={(event) =>
                setTipoComprobante(event.target.value as "BOLETA" | "FACTURA")
              }
            >
              <option value="BOLETA">Boleta (predeterminada)</option>
              <option value="FACTURA">Factura</option>
            </select>
          </div>
          <div className="col-md-6">
            <label htmlFor="client-search" className="form-label">
              Buscar cliente{" "}
              {tipoComprobante === "FACTURA"
                ? "(requerido para factura)"
                : "(opcional)"}
            </label>
            {selectedClient ? (
              <div className="selected-client">
                <div>
                  <strong>{selectedClient.nombre}</strong>
                  <div className="small text-body-secondary">
                    {[
                      selectedClient.documento,
                      selectedClient.telefono,
                      selectedClient.email,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Sin documento ni contacto registrado"}
                  </div>
                  {selectedClientAge !== null && (
                    <div className="small">
                      {promotionRules &&
                      selectedClientAge >= promotionRules.seniorMinimumAge
                        ? `Descuento de adulto mayor disponible: ${promotionRules.seniorDiscountPercentage}%.`
                        : `Edad registrada: ${selectedClientAge} años.`}
                    </div>
                  )}
                  {!selectedClient.fechaNacimiento && (
                    <div className="small text-body-secondary">
                      Sin fecha de nacimiento; no se puede validar el descuento
                      de adulto mayor.
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setSelectedClient(null);
                    setClientSearch("");
                  }}
                >
                  Cambiar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => {
                    setEditingClientId(selectedClient.id);
                    setClientName(selectedClient.nombre);
                    setClientDocument(selectedClient.documento ?? "");
                    setClientPhone(selectedClient.telefono ?? "");
                    setClientEmail(selectedClient.email ?? "");
                    setClientBirthDate(
                      selectedClient.fechaNacimiento?.slice(0, 10) ?? "",
                    );
                  }}
                >
                  Editar datos
                </button>
              </div>
            ) : (
              <>
                <input
                  id="client-search"
                  className="form-control"
                  type="search"
                  autoComplete="off"
                  maxLength={100}
                  placeholder="Nombre, documento, teléfono o correo"
                  value={clientSearch}
                  onChange={(event) => setClientSearch(event.target.value)}
                  aria-describedby="client-search-help"
                />
                <div id="client-search-help" className="form-text">
                  {clientSearch.trim()
                    ? `${clients.length}${hasMoreClients ? "+" : ""} resultado(s)${hasMoreClients ? " · afina la búsqueda para ver más" : ""}.`
                    : hasMoreClients
                      ? "Venta sin cliente · muestra los primeros 20; escribe para buscar."
                      : `Venta sin cliente · ${clients.length} clientes registrados.`}
                </div>
                {(clientSearch.trim() ||
                  clients.length > 0 ||
                  hasMoreClients) && (
                  <div
                    className="product-search-results"
                    aria-label="Resultados de clientes"
                  >
                    {clients.map((client) => (
                      <button
                        key={client.id}
                        className="product-search-result"
                        type="button"
                        onClick={() => {
                          setSelectedClient(client);
                          setClientSearch("");
                        }}
                      >
                        <span className="product-search-result-name">
                          {client.nombre}
                        </span>
                        <span className="product-search-result-meta">
                          {[client.documento, client.telefono, client.email]
                            .filter(Boolean)
                            .join(" · ") || "Sin documento ni contacto"}
                        </span>
                      </button>
                    ))}
                    {clientSearch.trim() && clients.length === 0 && (
                      <p className="product-search-empty mb-0" role="status">
                        No hay clientes que coincidan con esa búsqueda.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {tipoComprobante === "FACTURA" && (
          <div
            className={hasInvoiceRuc ? "form-text" : "alert alert-warning mb-0"}
            role={hasInvoiceRuc ? undefined : "status"}
          >
            {hasInvoiceRuc
              ? "Cliente con RUC registrado."
              : "Para la factura, selecciona un cliente registrado con RUC de 11 dígitos."}
          </div>
        )}

        <div className="row g-3">
          <div className="col-md-8">
            <label htmlFor="product-search" className="form-label">
              Buscar producto
            </label>
            <input
              id="product-search"
              className="form-control"
              type="search"
              autoComplete="off"
              maxLength={100}
              placeholder="Nombre, código de lote, categoría o ID"
              value={productSearch}
              onChange={(event) => {
                setProductSearch(event.target.value);
                setMedicamentoId("");
              }}
              aria-describedby="product-search-help"
            />
            <div id="product-search-help" className="form-text">
              {productSearch.trim()
                ? `${medicines.length}${hasMoreMedicines ? "+" : ""} resultado(s)${hasMoreMedicines ? " · afina la búsqueda para ver más" : ""}.`
                : hasMoreMedicines
                  ? "Mostrando los primeros 20 productos; escribe para buscar en el catálogo."
                  : `Catálogo disponible: ${medicines.length} productos.`}
            </div>
            <div
              className="product-search-results"
              aria-label="Resultados de productos"
            >
              {medicines.map((item) => {
                const inCart = cart.find(
                  (cartItem) => cartItem.medicamentoId === item.id,
                )?.cantidad;
                return (
                  <button
                    key={item.id}
                    className={`product-search-result${String(item.id) === medicamentoId ? " is-selected" : ""}`}
                    type="button"
                    aria-pressed={String(item.id) === medicamentoId}
                    onClick={() => setMedicamentoId(String(item.id))}
                  >
                    <span className="product-search-result-name">
                      {item.name}
                    </span>
                    <span className="product-search-result-meta">
                      {item.codes.length > 0
                        ? `Lote: ${item.codes.join(", ")}`
                        : `ID: ${item.id}`}
                      {" · "}
                      {item.category}
                      {" · "}Stock {item.stock}
                      {" · "}
                      {currency.format(item.price)}
                      {inCart !== undefined && ` · En carrito: ${inCart}`}
                    </span>
                  </button>
                );
              })}
              {medicines.length === 0 && (
                <p className="product-search-empty mb-0" role="status">
                  {productSearch.trim()
                    ? "No encontramos productos con esa búsqueda. Prueba con otro nombre, lote, categoría o ID."
                    : "No hay productos disponibles para la venta."}
                </p>
              )}
            </div>
          </div>
          <div className="col-md-4">
            <label htmlFor="quantity" className="form-label">
              Cantidad
            </label>
            <input
              id="quantity"
              className="form-control"
              type="number"
              min="1"
              max={
                medicamentoId
                  ? medicineById.get(Number(medicamentoId))?.stock
                  : undefined
              }
              step="1"
              value={cantidad}
              onChange={(event) => setCantidad(event.target.value)}
            />
            {medicamentoId && medicineById.get(Number(medicamentoId)) && (
              <p className="form-text mb-2">
                Seleccionado: {medicineById.get(Number(medicamentoId))?.name}
              </p>
            )}
            <button
              className="btn btn-outline-primary w-100"
              type="button"
              disabled={!medicamentoId}
              onClick={addToCart}
            >
              Agregar producto
            </button>
          </div>
        </div>

        <section
          className="sales-promotions"
          aria-labelledby="active-promotions-title"
        >
          <h4 id="active-promotions-title" className="h6 mb-2">
            Promociones activas
          </h4>
          {!promotionRules ? (
            <p className="text-body-secondary mb-0" role="status">
              Cargando promociones…
            </p>
          ) : activePromotion ? (
            <div className="sales-promotion">
              <strong>{activePromotion.name}</strong>
              <p className="mb-1">{activePromotion.description}</p>
              {promotionDiscountCents > 0 ? (
                <span className="sales-promotion-status">
                  Aplicada: ahorras{" "}
                  {currency.format(promotionDiscountCents / 100)} en el carrito.
                </span>
              ) : (
                <span className="sales-promotion-status">
                  {!activePromotion.productAvailable
                    ? `${activePromotion.productName} no tiene stock disponible en este momento.`
                    : activePromotion.productId === null
                      ? `Producto promocional no disponible: ${activePromotion.productName}.`
                      : `Compra ${currency.format(activePromotion.minimumOtherProductsSubtotal)} en otros productos y agrega ${activePromotion.productName}.`}
                  {activePromotion.productAvailable &&
                  eligiblePromotionSubtotalCents > 0 &&
                  eligiblePromotionSubtotalCents <
                    activePromotion.minimumOtherProductsSubtotal * 100
                    ? ` Te faltan ${currency.format((activePromotion.minimumOtherProductsSubtotal * 100 - eligiblePromotionSubtotalCents) / 100)}.`
                    : ""}
                </span>
              )}
            </div>
          ) : (
            <p className="text-body-secondary mb-0">
              No hay promociones activas configuradas.
            </p>
          )}
          {promotionRules &&
            selectedClientAge !== null &&
            selectedClientAge >= promotionRules.seniorMinimumAge && (
              <div className="sales-promotion mt-2">
                <strong>
                  {seniorDiscountCents > 0
                    ? "Descuento adulto mayor aplicado"
                    : "Beneficio de adulto mayor disponible"}
                </strong>
                <p className="mb-0">
                  {promotionRules.seniorDiscountPercentage}% sobre el total
                  después de las promociones de productos.
                  {seniorDiscountCents > 0
                    ? ` Ahorras ${currency.format(seniorDiscountCents / 100)}.`
                    : ""}
                </p>
              </div>
            )}
        </section>

        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Precio</th>
                <th>Cantidad</th>
                <th>Subtotal</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {cart.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-body-secondary">
                    Agrega uno o más productos a la venta.
                  </td>
                </tr>
              ) : (
                cart.map((item) => {
                  const medicine = medicineById.get(item.medicamentoId);
                  if (!medicine) return null;
                  return (
                    <tr key={item.medicamentoId}>
                      <td>
                        {medicine.name}
                        <div className="small text-body-secondary">
                          Disponible: {medicine.stock}
                        </div>
                      </td>
                      <td>{currency.format(medicine.price)}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            type="button"
                            aria-label={`Quitar una unidad de ${medicine.name}`}
                            disabled={item.cantidad <= 1}
                            onClick={() =>
                              updateCartQuantity(
                                item.medicamentoId,
                                item.cantidad - 1,
                              )
                            }
                          >
                            −
                          </button>
                          <span>{item.cantidad}</span>
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            type="button"
                            aria-label={`Agregar una unidad de ${medicine.name}`}
                            disabled={item.cantidad >= medicine.stock}
                            onClick={() =>
                              updateCartQuantity(
                                item.medicamentoId,
                                item.cantidad + 1,
                              )
                            }
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td>{currency.format(medicine.price * item.cantidad)}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          type="button"
                          onClick={() => removeFromCart(item.medicamentoId)}
                        >
                          Quitar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={3} className="text-end">
                  Subtotal
                </th>
                <th>{currency.format(cartSubtotalCents / 100)}</th>
                <th />
              </tr>
              {promotionDiscountCents > 0 && activePromotion && (
                <tr>
                  <td colSpan={3} className="text-end">
                    {activePromotion.name}
                  </td>
                  <td>−{currency.format(promotionDiscountCents / 100)}</td>
                  <td />
                </tr>
              )}
              {seniorDiscountCents > 0 && promotionRules && (
                <tr>
                  <td colSpan={3} className="text-end">
                    Adulto mayor ({promotionRules.seniorDiscountPercentage}%)
                  </td>
                  <td>−{currency.format(seniorDiscountCents / 100)}</td>
                  <td />
                </tr>
              )}
              <tr>
                <th colSpan={3} className="text-end">
                  Total
                </th>
                <th>{currency.format(cartTotal)}</th>
                <th />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="row g-3 align-items-end">
          <div className="col-md-6">
            <label htmlFor="payment" className="form-label">
              Método de pago
            </label>
            <select
              id="payment"
              className="form-select"
              value={metodoPago}
              onChange={(event) => setMetodoPago(event.target.value)}
            >
              <option value="EFECTIVO">Efectivo</option>
              <option value="TARJETA">Tarjeta</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>
          <div className="col-md-6 d-flex justify-content-md-end">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={
                !caja ||
                !promotionRules ||
                loading ||
                cart.length === 0 ||
                medicines.length === 0 ||
                (tipoComprobante === "FACTURA" && !hasInvoiceRuc)
              }
            >
              {loading
                ? "Registrando..."
                : `Confirmar ${tipoComprobante.toLowerCase()}`}
            </button>
          </div>
        </div>
      </form>

      {receipt && (
        <section
          className="card card-body mb-4 sale-receipt"
          aria-label="Comprobante de venta"
        >
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <div>
              <p className="mb-1 text-body-secondary">
                {receipt.comprobante?.tipo ?? "BOLETA"}
              </p>
              <h3 className="h5">
                {receipt.comprobante?.numero ?? `V-${receipt.id}`}
              </h3>
              <p className="small mb-1">
                Estado API local:{" "}
                {receipt.comprobante?.estadoEmision ?? "PENDIENTE"}
              </p>
              {receipt.comprobante?.codigoVerificacion && (
                <p className="small text-break mb-1">
                  Verificación de prueba:{" "}
                  {receipt.comprobante.codigoVerificacion}
                </p>
              )}
              {receipt.comprobante?.mensajeEmision && (
                <p className="small text-body-secondary mb-1">
                  {receipt.comprobante.mensajeEmision}
                </p>
              )}
              <p className="mb-1">
                {new Date(receipt.createdAt).toLocaleString()}
              </p>
              <p className="mb-0">
                Cliente: {receipt.cliente?.nombre ?? "Cliente ocasional"}
              </p>
              {receipt.cliente?.documento && (
                <p className="mb-0">Documento: {receipt.cliente.documento}</p>
              )}
            </div>
            <div className="d-flex flex-wrap gap-2 sale-receipt-actions">
              {receipt.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (
                <button
                  className="btn btn-outline-warning"
                  type="button"
                  disabled={retryingSaleId === receipt.id}
                  onClick={() => void retryDocumentEmission(receipt.id)}
                >
                  {retryingSaleId === receipt.id
                    ? "Reintentando..."
                    : "Reintentar emisión local"}
                </button>
              )}
              <button
                className="btn btn-outline-primary"
                type="button"
                onClick={() => window.print()}
              >
                Imprimir comprobante
              </button>
            </div>
          </div>
          <div className="table-responsive mt-3">
            <table className="table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {receiptItems.map((item) => (
                  <tr key={item.name}>
                    <td>{item.name}</td>
                    <td>{item.cantidad}</td>
                    <td>{currency.format(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={2} className="text-end">
                    Total ({receipt.metodoPago})
                  </th>
                  <th>{currency.format(receipt.total)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
          {receipt.subtotalBruto !== null &&
            receipt.subtotalBruto !== undefined &&
            receipt.descuentoTotal !== null &&
            receipt.descuentoTotal > 0 && (
              <div className="sale-receipt-discounts">
                <p className="mb-1">
                  Subtotal: {currency.format(receipt.subtotalBruto)}
                </p>
                <p className="mb-1">
                  Descuentos: −{currency.format(receipt.descuentoTotal)}
                </p>
                {receipt.promocionesAplicadas && (
                  <p className="mb-0">
                    Aplicados: {receipt.promocionesAplicadas}
                  </p>
                )}
              </div>
            )}
          <p className="small text-body-secondary mb-0">
            Documento interno de FarmaCore. No es un comprobante electrónico
            autorizado por SUNAT.
          </p>
        </section>
      )}

      <section>
        <h3 className="h5">Historial de ventas</h3>
        <div className="list-group">
          {ventas.map((sale) => (
            <article className="list-group-item" key={sale.id}>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div>
                  <strong>
                    {sale.comprobante?.tipo ?? "Venta"}{" "}
                    {sale.comprobante?.numero ?? `#${sale.id}`}
                  </strong>
                  <div>
                    {currency.format(sale.total)} — {sale.metodoPago} —{" "}
                    {new Date(sale.createdAt).toLocaleString()}
                  </div>
                  {sale.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (
                    <div className="small text-warning-emphasis">
                      Documento local pendiente:{" "}
                      {sale.comprobante?.mensajeEmision ??
                        "sin respuesta del simulador"}
                    </div>
                  )}
                  {sale.descuentoTotal !== null && sale.descuentoTotal > 0 && (
                    <div className="small text-success">
                      Descuento: {currency.format(sale.descuentoTotal)}
                      {sale.promocionesAplicadas
                        ? ` · ${sale.promocionesAplicadas}`
                        : ""}
                    </div>
                  )}
                  <div className="small text-body-secondary">
                    {sale.detalles
                      .map(
                        (detail) =>
                          `${detail.cantidad} × ${detail.medicamento.nombre}`,
                      )
                      .join(", ")}
                  </div>
                </div>
                <div className="d-flex gap-2">
                  {sale.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO" && (
                    <button
                      className="btn btn-sm btn-outline-warning"
                      type="button"
                      disabled={retryingSaleId === sale.id}
                      onClick={() => void retryDocumentEmission(sale.id)}
                    >
                      {retryingSaleId === sale.id
                        ? "Reintentando..."
                        : "Reintentar"}
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-outline-primary"
                    type="button"
                    onClick={() => selectReceipt(sale, true)}
                  >
                    Ver / imprimir
                  </button>
                </div>
              </div>
            </article>
          ))}
          {ventas.length === 0 && (
            <div className="list-group-item text-body-secondary">
              Todavía no hay ventas registradas.
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
