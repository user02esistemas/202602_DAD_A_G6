import { Router, Request, Response } from "express";
import { Medicamento, Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";
import {
  ageOnDate,
  fromCents,
  hashSaleRequest,
  InsufficientStockError,
  calculateSaleDiscounts,
  mergeSaleItems,
  peruTodayAsUtcDate,
  planFefoConsumption,
  toCents
} from "../../domain/sales";
import { emitirDocumentoLocal, LocalDocumentInput } from "../../services/documentosClient";

const prisma = new PrismaClient();
const router = Router();

const seniorMinimumAge = 60;
const seniorDiscountPercentage = 5;
const promotionMinimumOtherProductsSubtotal = 50;
const promotionProductName = "Champú familiar 400ml";
const promotionProductDiscountPercentage = 50;
const promotionMaximumUnits = 1;

type SaleSegment = {
  loteId: number;
  precioCompra: number;
  cantidad: number;
  subtotalAntesDescuentoCents: number;
  descuentoPromocionCents: number;
  descuentoAdultoMayorCents: number;
};

type SaleItemPlan = {
  medicamento: Medicamento;
  cantidad: number;
  precioCents: number;
  descuentoPromocionCents: number;
  descuentoAdultoMayorCents: number;
  segmentos: SaleSegment[];
};

const saleInclude = {
  detalles: { include: { medicamento: { select: { nombre: true } } } },
  cliente: { select: { id: true, nombre: true, documento: true } },
  comprobante: true
} satisfies Prisma.VentaInclude;

type SaleRecord = Prisma.VentaGetPayload<{ include: typeof saleInclude }>;

async function loadSale(id: number) {
  return prisma.venta.findUnique({ where: { id }, include: saleInclude });
}

function localDocumentInput(sale: SaleRecord): LocalDocumentInput {
  if (!sale.comprobante) throw new Error(`Sale ${sale.id} has no document to issue.`);
  if (sale.comprobante.tipo !== "BOLETA" && sale.comprobante.tipo !== "FACTURA") {
    throw new Error(`Sale ${sale.id} has an unsupported document type.`);
  }
  return {
    ventaId: sale.id,
    numero: sale.comprobante.numero,
    tipo: sale.comprobante.tipo,
    fechaVenta: sale.createdAt,
    total: sale.total,
    cliente: sale.cliente
      ? { nombre: sale.cliente.nombre, documento: sale.cliente.documento }
      : null,
    detalles: sale.detalles.map((detail) => ({
      medicamentoId: detail.medicamentoId,
      nombre: detail.medicamento.nombre,
      cantidad: detail.cantidad,
      subtotal: detail.subtotal
    }))
  };
}

async function issueLocalDocument(saleId: number, throwOnFailure: boolean) {
  const sale = await loadSale(saleId);
  if (!sale) return null;
  if (!sale.comprobante || sale.comprobante.estadoEmision === "SIMULADO_ACEPTADO") return sale;

  try {
    const emission = await emitirDocumentoLocal(localDocumentInput(sale));
    await prisma.comprobante.update({
      where: { id: sale.comprobante.id },
      data: {
        estadoEmision: emission.estadoEmision,
        codigoVerificacion: emission.codigoVerificacion,
        fechaEmision: new Date(emission.fechaEmision),
        mensajeEmision: emission.mensajeEmision
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido al emitir el documento local.";
    console.error(JSON.stringify({ event: "document-emission-failed", saleId, message }));
    await prisma.comprobante.update({
      where: { id: sale.comprobante.id },
      data: {
        estadoEmision: "PENDIENTE",
        mensajeEmision: message.slice(0, 500)
      }
    });
    if (throwOnFailure) {
      throw Object.assign(new Error("La venta está registrada, pero el documento sigue pendiente. Reintenta la emisión."), {
        status: 503
      });
    }
  }
  return loadSale(saleId);
}

router.get("/", authJwt, checkRole("Colaborador", "Administrador"), async (_req: Request, res: Response) => {
  const sales = await prisma.venta.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      detalles: { include: { medicamento: { select: { nombre: true } } } },
      cliente: { select: { id: true, nombre: true, documento: true } },
      comprobante: true
    }
  });
  res.json(sales);
});

router.get("/promociones", authJwt, checkRole("Colaborador", "Administrador"), async (_req: Request, res: Response) => {
  const product = await prisma.medicamento.findUnique({
    where: { nombre: promotionProductName },
    select: {
      id: true,
      lotes: {
        where: { cantidadDisponible: { gt: 0 }, fechaVencimiento: { gte: peruTodayAsUtcDate() } },
        select: { cantidadDisponible: true }
      }
    }
  });
  res.json({
    seniorMinimumAge,
    seniorDiscountPercentage,
    activePromotions: [{
      id: "shampoo-half-price",
      name: `${promotionProductName} a mitad de precio`,
      description: `Por compras de ${promotionMinimumOtherProductsSubtotal.toFixed(2)} soles o más en otros productos, agrega una unidad de ${promotionProductName} con ${promotionProductDiscountPercentage}% de descuento.`,
      active: Boolean(product),
      minimumOtherProductsSubtotal: promotionMinimumOtherProductsSubtotal,
      productId: product?.id ?? null,
      productAvailable: Boolean(product?.lotes.some((lote) => lote.cantidadDisponible > 0)),
      productName: promotionProductName,
      discountPercentage: promotionProductDiscountPercentage,
      maximumUnits: promotionMaximumUnits
    }]
  });
});

router.post(
  "/",
  authJwt,
  checkRole("Colaborador", "Administrador"),
  async (req: Request, res: Response) => {
    const requestSchema = z.object({
      metodoPago: z.enum(["EFECTIVO", "TARJETA", "TRANSFERENCIA"]),
      items: z.array(z.object({
        medicamentoId: z.number().int().positive(),
        cantidad: z.number().int().positive().max(100_000)
      })).min(1).max(100),
      clienteId: z.number().int().positive().optional(),
      tipoComprobante: z.enum(["BOLETA", "FACTURA"]).optional()
    });
    const parsedRequest = requestSchema.safeParse(req.body);
    if (!parsedRequest.success) {
      return res.status(400).json({
        error: "Los datos de la venta no son válidos.",
        details: parsedRequest.error.issues
      });
    }

    const { metodoPago, items, clienteId, tipoComprobante } = parsedRequest.data;
    let normalizedItems: Array<{ medicamentoId: number; cantidad: number }>;
    try {
      normalizedItems = mergeSaleItems(items);
    } catch (error) {
      if (error instanceof RangeError) return res.status(400).json({ error: error.message });
      throw error;
    }
    const tipo = tipoComprobante ?? "BOLETA";
    const idempotencyKey = req.header("Idempotency-Key");
    if (idempotencyKey !== undefined && !/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
      return res.status(400).json({ error: "La clave de idempotencia no es válida." });
    }
    const requestHash = hashSaleRequest({
      metodoPago,
      items: normalizedItems,
      clienteId: clienteId ?? null,
      tipoComprobante: tipo
    });
    const userId = req.user.userId;
    const clientError = (message: string, status: number) => Object.assign(new Error(message), { status });

    let result: { sale: SaleRecord; replayed: boolean };
    try {
      result = await prisma.$transaction(async (tx): Promise<{ sale: SaleRecord; replayed: boolean }> => {
      if (idempotencyKey) {
        const request = await tx.solicitudVenta.findUnique({
          where: { idempotencyKey },
          include: { venta: { include: saleInclude } }
        });
        if (request) {
          if (request.usuarioId !== userId || request.solicitudHash !== requestHash) {
            throw clientError("La clave de idempotencia ya se usó con otra solicitud.", 409);
          }
          return { sale: request.venta, replayed: true };
        }
      }

      const caja = await tx.caja.findFirst({ where: { userId, estado: "OPEN" } });
      if (!caja) throw clientError("No hay una caja abierta.", 400);

      let cliente = null;
      if (clienteId !== undefined) {
        cliente = await tx.cliente.findUnique({ where: { id: clienteId } });
        if (!cliente) throw clientError("Cliente no encontrado.", 400);
      }
      if (tipo === "FACTURA" && (!cliente || !cliente.documento || !/^\d{11}$/.test(cliente.documento))) {
        throw clientError("La factura requiere un cliente registrado con RUC de 11 dígitos.", 400);
      }

      const venta = await tx.venta.create({
        data: { usuarioId: userId, cajaId: caja.id, clienteId, metodoPago }
      });

      const promoProduct = await tx.medicamento.findUnique({
        where: { nombre: promotionProductName },
        select: { id: true }
      });
      const itemPlans: SaleItemPlan[] = [];
      const saleDate = peruTodayAsUtcDate();

      for (const item of normalizedItems) {
        const medicamento = await tx.medicamento.findUnique({ where: { id: item.medicamentoId } });
        if (!medicamento) throw clientError(`No existe el producto ${item.medicamentoId}.`, 400);
        const lotes = await tx.lote.findMany({
          where: {
            medicamentoId: item.medicamentoId,
            cantidadDisponible: { gt: 0 },
            fechaVencimiento: { gte: saleDate }
          },
          orderBy: { fechaVencimiento: "asc" }
        });
        let consumption;
        try {
          consumption = planFefoConsumption(lotes, item.cantidad);
        } catch (error) {
          if (error instanceof InsufficientStockError) {
            throw clientError(`Stock insuficiente para ${medicamento.nombre}.`, 409);
          }
          throw error;
        }

        const precioCents = toCents(medicamento.precioVenta);
        itemPlans.push({
          medicamento,
          cantidad: item.cantidad,
          precioCents,
          descuentoPromocionCents: 0,
          descuentoAdultoMayorCents: 0,
          segmentos: consumption.map((segment) => {
            const lote = lotes.find(({ id }) => id === segment.loteId);
            if (!lote) throw new Error(`FEFO plan references an unknown lot ${segment.loteId}.`);
            return {
              loteId: lote.id,
              precioCompra: lote.precioCompra,
              cantidad: segment.cantidad,
              subtotalAntesDescuentoCents: 0,
              descuentoPromocionCents: 0,
              descuentoAdultoMayorCents: 0
            };
          })
        });
      }

      const isSenior = cliente?.fechaNacimiento
        ? ageOnDate(cliente.fechaNacimiento) >= seniorMinimumAge
        : false;
      const discounts = calculateSaleDiscounts(
        itemPlans.map((plan) => ({
          medicamentoId: plan.medicamento.id,
          precioCents: plan.precioCents,
          segmentos: plan.segmentos.map(({ cantidad }) => ({ cantidad }))
        })),
        {
          promotionProductId: promoProduct?.id ?? null,
          promotionMinimumOtherProductsSubtotalCents: toCents(promotionMinimumOtherProductsSubtotal),
          promotionPercentage: promotionProductDiscountPercentage,
          promotionMaximumUnits,
          seniorEligible: isSenior,
          seniorPercentage: seniorDiscountPercentage
        }
      );
      itemPlans.forEach((plan, planIndex) => {
        plan.descuentoPromocionCents = discounts.promotionSegments[planIndex]
          .reduce((sum, amount) => sum + amount, 0);
        plan.descuentoAdultoMayorCents = discounts.seniorSegments[planIndex]
          .reduce((sum, amount) => sum + amount, 0);
        plan.segmentos.forEach((segmento, segmentIndex) => {
          segmento.descuentoPromocionCents = discounts.promotionSegments[planIndex][segmentIndex];
          segmento.descuentoAdultoMayorCents = discounts.seniorSegments[planIndex][segmentIndex];
          segmento.subtotalAntesDescuentoCents =
            plan.precioCents * segmento.cantidad - segmento.descuentoPromocionCents;
        });
      });

      const subtotalBrutoCents = discounts.subtotalBrutoCents;
      const descuentoPromocionCents = discounts.promotionDiscountCents;
      const descuentoAdultoMayorCents = discounts.seniorDiscountCents;
      const descuentoTotalCents = discounts.totalDiscountCents;
      const totalVentaCents = discounts.totalCents;
      const promocionesAplicadas = [
        ...(descuentoPromocionCents > 0 ? [`${promotionProductName} a mitad de precio`] : []),
        ...(descuentoAdultoMayorCents > 0 ? [`Descuento adulto mayor ${seniorDiscountPercentage}%`] : [])
      ].join(" | ");

      let costoTotal = 0;

      for (const plan of itemPlans) {
        for (const segmento of plan.segmentos) {
          const stockUpdate = await tx.lote.updateMany({
            where: {
              id: segmento.loteId,
              cantidadDisponible: { gte: segmento.cantidad },
              fechaVencimiento: { gte: saleDate }
            },
            data: { cantidadDisponible: { decrement: segmento.cantidad } }
          });
          if (stockUpdate.count !== 1) {
            throw clientError(`El stock de ${plan.medicamento.nombre} cambió durante la venta. Actualiza el carrito.`, 409);
          }
          await tx.movimientoInventario.create({
            data: {
              loteId: segmento.loteId,
              tipo: "SALIDA",
              referencia: `Venta V-${venta.id}`,
              cantidad: segmento.cantidad,
              usuarioId: userId
            }
          });
          await tx.detalleVenta.create({
            data: {
              ventaId: venta.id,
              medicamentoId: plan.medicamento.id,
              loteId: segmento.loteId,
              cantidad: segmento.cantidad,
              precioUnitario: fromCents(plan.precioCents),
              descuento: fromCents(segmento.descuentoPromocionCents + segmento.descuentoAdultoMayorCents),
              subtotal: fromCents(
                segmento.subtotalAntesDescuentoCents - segmento.descuentoAdultoMayorCents
              )
            }
          });
          costoTotal += segmento.precioCompra * segmento.cantidad;
        }
      }

      const totalVenta = fromCents(totalVentaCents);
      const gananciaReal = totalVenta - costoTotal;
      await tx.venta.update({
        where: { id: venta.id },
        data: {
          total: totalVenta,
          subtotalBruto: fromCents(subtotalBrutoCents),
          descuentoTotal: fromCents(descuentoTotalCents),
          promocionesAplicadas,
          gananciaReal
        }
      });
      const numero = `${tipo === "FACTURA" ? "F" : "B"}001-${String(venta.id).padStart(8, "0")}`;
      await tx.comprobante.create({
        data: { ventaId: venta.id, numero, tipo, estadoEmision: "PENDIENTE" }
      });
      if (idempotencyKey) {
        await tx.solicitudVenta.create({
          data: { idempotencyKey, solicitudHash: requestHash, usuarioId: userId, ventaId: venta.id }
        });
      }

      const ventaCompleta = await tx.venta.findUniqueOrThrow({
        where: { id: venta.id },
        include: saleInclude
      });

      return { sale: ventaCompleta, replayed: false };
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null;
      if (code === "P2034" && !idempotencyKey) {
        return res.status(409).json({
          error: "El inventario cambió durante la venta. Actualiza el carrito e inténtalo de nuevo."
        });
      }
      if (idempotencyKey && (code === "P2002" || code === "P2034")) {
        const existing = await prisma.solicitudVenta.findUnique({
          where: { idempotencyKey },
          include: { venta: { include: saleInclude } }
        });
        if (existing?.usuarioId === userId && existing.solicitudHash === requestHash) {
          result = { sale: existing.venta, replayed: true };
        } else {
          return res.status(409).json({
            error: "La venta tuvo un conflicto concurrente. Reintenta con la misma clave de idempotencia."
          });
        }
      } else {
        throw error;
      }
    }

    const issuedSale = await issueLocalDocument(result.sale.id, false);
    if (!issuedSale) throw new Error(`Sale ${result.sale.id} could not be reloaded after commit.`);
    res.status(result.replayed ? 200 : 201).json({
      ...issuedSale,
      codigo: `V-${issuedSale.id}`,
      numero: issuedSale.comprobante?.numero,
      tipoComprobante: issuedSale.comprobante?.tipo,
      ...(issuedSale.comprobante?.estadoEmision !== "SIMULADO_ACEPTADO"
        ? { avisoEmisionPendiente: issuedSale.comprobante?.mensajeEmision ?? "El comprobante está pendiente de emisión." }
        : {})
    });
  }
);

router.post(
  "/:id/comprobante/reintentar",
  authJwt,
  checkRole("Colaborador", "Administrador"),
  async (req: Request, res: Response) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "ID de venta no válido." });
    const sale = await loadSale(id);
    if (!sale) return res.status(404).json({ error: "Venta no encontrada." });
    if (!sale.comprobante) return res.status(409).json({ error: "La venta no tiene comprobante asociado." });
    if (sale.comprobante.estadoEmision === "SIMULADO_ACEPTADO") {
      return res.json(sale);
    }
    const retriedSale = await issueLocalDocument(id, true);
    if (!retriedSale) return res.status(404).json({ error: "Venta no encontrada." });
    return res.json(retriedSale);
  }
);

export default router;