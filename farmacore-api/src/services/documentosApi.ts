import { createHash } from "node:crypto";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import { z } from "zod";

dotenv.config();

const port = Number(process.env.DOCUMENTOS_API_PORT ?? 4011);
const app = express();

const documentSchema = z.object({
  ventaId: z.number().int().positive(),
  numero: z.string().regex(/^[BF]001-\d{8}$/),
  tipo: z.enum(["BOLETA", "FACTURA"]),
  fechaVenta: z.string().datetime(),
  total: z.number().finite().nonnegative(),
  cliente: z.object({
    nombre: z.string().min(1).max(200),
    documento: z.string().max(20).nullable()
  }).nullable(),
  detalles: z.array(z.object({
    medicamentoId: z.number().int().positive(),
    nombre: z.string().min(1).max(200),
    cantidad: z.number().int().positive(),
    subtotal: z.number().finite().nonnegative()
  }).strict()).min(1).max(500)
}).strict();

app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "256kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", servicio: "documentos-local", modo: "simulacion" });
});

app.post("/api/v1/comprobantes", (req, res) => {
  const parsed = documentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Solicitud de comprobante de prueba no válida." });
  }

  const input = parsed.data;
  const expectedKey = `venta:${input.ventaId}`;
  if (req.header("Idempotency-Key") !== expectedKey) {
    return res.status(400).json({ error: "La clave de idempotencia no coincide con la venta." });
  }
  if (
    (input.tipo === "BOLETA" && !input.numero.startsWith("B"))
    || (input.tipo === "FACTURA" && (!input.numero.startsWith("F") || !/^\d{11}$/.test(input.cliente?.documento ?? "")))
    || Math.round(input.detalles.reduce((sum, detail) => sum + detail.subtotal, 0) * 100) !== Math.round(input.total * 100)
  ) {
    return res.status(400).json({ error: "Los datos del comprobante de prueba no son coherentes." });
  }

  const canonicalDocument = {
    version: 1,
    ventaId: input.ventaId,
    numero: input.numero,
    tipo: input.tipo,
    fechaVenta: input.fechaVenta,
    total: input.total,
    cliente: input.cliente,
    detalles: input.detalles
  };
  const codigoVerificacion = createHash("sha256")
    .update(JSON.stringify(canonicalDocument))
    .digest("hex");

  return res.json({
    estadoEmision: "SIMULADO_ACEPTADO",
    codigoVerificacion,
    fechaEmision: input.fechaVenta,
    mensajeEmision: "Documento procesado por la API local de simulación. No tiene validez tributaria."
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

app.use((error: Error & { status?: number; type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(error);
  const status = error.status ?? (error.type === "entity.too.large" ? 413 : error.type === "entity.parse.failed" ? 400 : 500);
  res.status(status).json({ error: status >= 500 ? "Error interno del servicio local." : error.message });
});

if (require.main === module) {
  app.listen(port, "127.0.0.1", () => {
    console.log(`Local document simulation API listening on http://127.0.0.1:${port}`);
  });
}

export default app;
