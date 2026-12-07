import { z } from "zod";

const responseSchema = z.object({
  estadoEmision: z.literal("SIMULADO_ACEPTADO"),
  codigoVerificacion: z.string().regex(/^[a-f0-9]{64}$/),
  fechaEmision: z.string().datetime(),
  mensajeEmision: z.string().min(1).max(300)
});

export interface LocalDocumentInput {
  ventaId: number;
  numero: string;
  tipo: "BOLETA" | "FACTURA";
  fechaVenta: Date;
  total: number;
  cliente: { nombre: string; documento: string | null } | null;
  detalles: Array<{
    medicamentoId: number;
    nombre: string;
    cantidad: number;
    subtotal: number;
  }>;
}

export async function emitirDocumentoLocal(input: LocalDocumentInput) {
  const baseUrl = process.env.DOCUMENTOS_API_URL ?? "http://127.0.0.1:4011";
  const url = new URL("/api/v1/comprobantes", baseUrl);
  if (
    url.protocol !== "http:"
    || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    || url.username
    || url.password
  ) {
    throw new Error("La API de documentos debe ser un servicio HTTP local en loopback.");
  }
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": `venta:${input.ventaId}`
    },
    body: JSON.stringify({ ...input, fechaVenta: input.fechaVenta.toISOString() }),
    signal: AbortSignal.timeout(3_000)
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Local document API returned ${response.status}: ${body.slice(0, 200)}`);
  }

  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("Local document API returned an invalid response.");
  }
  return parsed.data;
}
