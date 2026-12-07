import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";

const prisma = new PrismaClient();
const router = Router();
const TOP_PAGE_SIZE = 20;
const KARDEX_PAGE_SIZE = 50;

function parseDate(value: unknown, fallback: Date): Date | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
}

function getDateRange(query: Request["query"]) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const defaultStart = new Date(today);
  defaultStart.setUTCDate(defaultStart.getUTCDate() - 29);

  const start = parseDate(query.desde, defaultStart);
  const end = parseDate(query.hasta, today);
  if (!start || !end || start > end) return null;

  const exclusiveEnd = new Date(end);
  exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
  const days = (exclusiveEnd.getTime() - start.getTime()) / 86_400_000;
  if (days > 366) return null;
  return { start, end, exclusiveEnd };
}

function getPositiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

router.get(
  "/",
  authJwt,
  checkRole("Administrador"),
  async (req: Request, res: Response) => {
    const range = getDateRange(req.query);
    const page = getPositiveInteger(req.query.pagina, 1);
    if (!range || !page) {
      return res.status(400).json({ error: "Rango de fechas o página inválidos; máximo 366 días." });
    }

    const saleFilter = { createdAt: { gte: range.start, lt: range.exclusiveEnd } };
    const [sales, details, dailySales, payments, productGroups, lots, orders, medicines] = await Promise.all([
      prisma.venta.aggregate({
        where: saleFilter,
        _sum: { total: true, gananciaReal: true },
        _count: { id: true }
      }),
      prisma.detalleVenta.aggregate({
        where: { venta: saleFilter },
        _sum: { cantidad: true }
      }),
      prisma.venta.findMany({
        where: saleFilter,
        select: { createdAt: true, total: true },
        orderBy: { createdAt: "asc" }
      }),
      prisma.venta.groupBy({
        by: ["metodoPago"],
        where: saleFilter,
        _sum: { total: true },
        _count: { _all: true }
      }),
      prisma.detalleVenta.groupBy({
        by: ["medicamentoId"],
        where: { venta: saleFilter },
        _sum: { cantidad: true, subtotal: true },
        _count: { _all: true },
        orderBy: [{ _sum: { cantidad: "desc" } }, { medicamentoId: "asc" }]
      }),
      prisma.lote.findMany({
        where: { cantidadDisponible: { gt: 0 } },
        select: {
          medicamentoId: true,
          cantidadDisponible: true,
          fechaVencimiento: true,
          codigo: true,
          precioCompra: true,
          medicamento: { select: { nombre: true, categoria: true, stockMinimo: true, precioVenta: true } }
        }
      }),
      prisma.pedidoProveedor.count(),
      prisma.medicamento.findMany({
        select: { id: true, nombre: true, categoria: true, stockMinimo: true }
      })
    ]);

    const medicineById = new Map(medicines.map((medicine) => [medicine.id, medicine]));

    const daily = new Map<string, { ventas: number; total: number }>();
    for (let cursor = new Date(range.start); cursor < range.exclusiveEnd; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      daily.set(cursor.toISOString().slice(0, 10), { ventas: 0, total: 0 });
    }
    for (const sale of dailySales) {
      const day = daily.get(sale.createdAt.toISOString().slice(0, 10));
      if (day) {
        day.ventas += 1;
        day.total += sale.total;
      }
    }

    const inventory = new Map(medicines.map((medicine) => [medicine.id, {
      stock: 0,
      lotes: [] as Array<{ codigo: string; cantidad: number; vence: Date; precioCompra: number }>,
      nombre: medicine.nombre,
      categoria: medicine.categoria,
      stockMinimo: medicine.stockMinimo
    }]));
    for (const lot of lots) {
      const current = inventory.get(lot.medicamentoId);
      if (!current) throw new Error(`Lote ${lot.codigo} referencia un producto inexistente.`);
      current.stock += lot.cantidadDisponible;
      current.lotes.push({
        codigo: lot.codigo,
        cantidad: lot.cantidadDisponible,
        vence: lot.fechaVencimiento,
        precioCompra: lot.precioCompra
      });
      inventory.set(lot.medicamentoId, current);
    }

    const now = new Date();
    now.setUTCHours(0, 0, 0, 0);
    const expiryLimit = new Date(now);
    expiryLimit.setUTCDate(expiryLimit.getUTCDate() + 30);
    const byExpiry = lots.flatMap((lot) => lot.fechaVencimiento <= expiryLimit
      ? [{
          medicamentoId: lot.medicamentoId,
          medicamento: lot.medicamento.nombre,
          categoria: lot.medicamento.categoria,
          lote: lot.codigo,
          cantidad: lot.cantidadDisponible,
          vence: lot.fechaVencimiento,
          diasRestantes: Math.ceil((lot.fechaVencimiento.getTime() - now.getTime()) / 86_400_000)
        }]
      : []);
    const expired = byExpiry.filter((lot) => lot.diasRestantes < 0);
    const expiringSoon = byExpiry.filter((lot) => lot.diasRestantes >= 0);
    const lowStock = [...inventory.entries()]
      .filter(([, product]) => product.stock <= product.stockMinimo)
      .map(([medicamentoId, product]) => ({
        medicamentoId,
        medicamento: product.nombre,
        categoria: product.categoria,
        stock: product.stock,
        stockMinimo: product.stockMinimo,
        cantidadSugerida: Math.max(product.stockMinimo * 2 - product.stock, product.stockMinimo)
      }))
      .sort((a, b) => a.stock - b.stock);

    const topProducts = productGroups
      .slice((page - 1) * TOP_PAGE_SIZE, page * TOP_PAGE_SIZE)
      .map((group) => ({
        medicamentoId: group.medicamentoId,
        medicamento: medicineById.get(group.medicamentoId)?.nombre ?? "Producto eliminado",
        categoria: medicineById.get(group.medicamentoId)?.categoria ?? "Sin categoría",
        unidades: group._sum.cantidad ?? 0,
        ventas: group._count._all,
        total: group._sum.subtotal ?? 0
      }));

    return res.json({
      periodo: { desde: range.start, hasta: range.end },
      resumen: {
        cantidadVentas: sales._count.id,
        totalVentas: sales._sum.total ?? 0,
        gananciaReal: sales._sum.gananciaReal ?? 0,
        unidadesVendidas: details._sum.cantidad ?? 0,
        medicamentos: medicines.length,
        unidadesEnInventario: lots.reduce((sum, lot) => sum + lot.cantidadDisponible, 0),
        pedidosProveedor: orders
      },
      ventasDiarias: [...daily.entries()].map(([fecha, values]) => ({ fecha, ...values })),
      metodosPago: payments.map((payment) => ({
        metodo: payment.metodoPago,
        cantidad: payment._count._all,
        total: payment._sum.total ?? 0
      })),
      productosMasVendidos: {
        pagina: page,
        porPagina: TOP_PAGE_SIZE,
        total: productGroups.length,
        paginas: Math.max(1, Math.ceil(productGroups.length / TOP_PAGE_SIZE)),
        items: topProducts
      },
      alertas: { vencidos: expired, porVencer: expiringSoon, stockBajo: lowStock },
      catalogo: medicines.sort((a, b) => a.nombre.localeCompare(b.nombre))
    });
  }
);

router.get(
  "/kardex",
  authJwt,
  checkRole("Administrador", "Almacenero"),
  async (req: Request, res: Response) => {
    const medicamentoId = getPositiveInteger(req.query.medicamentoId, 0);
    const page = getPositiveInteger(req.query.pagina, 1);
    const range = getDateRange(req.query);
    if (!medicamentoId || !page || !range) {
      return res.status(400).json({ error: "Producto, rango de fechas o página inválidos." });
    }

    const medicamento = await prisma.medicamento.findUnique({
      where: { id: medicamentoId },
      select: { id: true, nombre: true, categoria: true }
    });
    if (!medicamento) return res.status(404).json({ error: "Producto no encontrado." });

    const movementFilter = { lote: { medicamentoId } };
    const [openingIn, openingOut, movements, currentLots] = await Promise.all([
      prisma.movimientoInventario.aggregate({
        where: { ...movementFilter, fecha: { lt: range.start }, tipo: "ENTRADA" },
        _sum: { cantidad: true }
      }),
      prisma.movimientoInventario.aggregate({
        where: { ...movementFilter, fecha: { lt: range.start }, tipo: "SALIDA" },
        _sum: { cantidad: true }
      }),
      prisma.movimientoInventario.findMany({
        where: { ...movementFilter, fecha: { gte: range.start, lt: range.exclusiveEnd } },
        include: { lote: { select: { codigo: true } }, usuario: { select: { nombre: true } } },
        orderBy: [{ fecha: "asc" }, { id: "asc" }]
      }),
      prisma.lote.aggregate({
        where: { medicamentoId },
        _sum: { cantidadDisponible: true }
      })
    ]);

    let balance = (openingIn._sum.cantidad ?? 0) - (openingOut._sum.cantidad ?? 0);
    const rows = movements.map((movement) => {
      const entrada = movement.tipo === "ENTRADA" ? movement.cantidad : 0;
      const salida = movement.tipo === "SALIDA" ? movement.cantidad : 0;
      balance += entrada - salida;
      return {
        id: movement.id,
        fecha: movement.fecha,
        tipo: movement.tipo,
        referencia: movement.referencia,
        lote: movement.lote.codigo,
        entrada,
        salida,
        saldo: balance,
        usuario: movement.usuario.nombre
      };
    });
    const offset = (page - 1) * KARDEX_PAGE_SIZE;

    return res.json({
      medicamento,
      periodo: { desde: range.start, hasta: range.end },
      saldoInicial: (openingIn._sum.cantidad ?? 0) - (openingOut._sum.cantidad ?? 0),
      stockActual: currentLots._sum.cantidadDisponible ?? 0,
      pagina: page,
      porPagina: KARDEX_PAGE_SIZE,
      total: rows.length,
      paginas: Math.max(1, Math.ceil(rows.length / KARDEX_PAGE_SIZE)),
      movimientos: rows.slice(offset, offset + KARDEX_PAGE_SIZE)
    });
  }
);

export default router;
