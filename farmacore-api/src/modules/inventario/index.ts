import { Router, Request, Response } from "express";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";
import { peruTodayAsUtcDate } from "../../domain/sales";

const prisma = new PrismaClient();
const router = Router();

router.get("/buscar", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (req: Request, res: Response) => {
  const parsedQuery = z.string().trim().max(100).optional().safeParse(req.query.q);
  if (!parsedQuery.success) {
    return res.status(400).json({ error: "El texto de búsqueda no es válido." });
  }

  const query = parsedQuery.data ?? "";
  const availableLots = {
    cantidadDisponible: { gt: 0 },
    fechaVencimiento: { gte: peruTodayAsUtcDate() }
  };
  const searchConditions: Prisma.MedicamentoWhereInput[] = [
    { nombre: { contains: query } },
    { categoria: { contains: query } },
    { lotes: { some: { ...availableLots, codigo: { contains: query } } } }
  ];
  if (Number.isSafeInteger(Number(query)) && query.length > 0) {
    searchConditions.push({ id: Number(query) });
  }

  const products = await prisma.medicamento.findMany({
    where: {
      lotes: { some: availableLots },
      ...(query ? { OR: searchConditions } : {})
    },
    include: {
      lotes: {
        where: availableLots,
        select: { codigo: true, cantidadDisponible: true },
        orderBy: { fechaVencimiento: "asc" }
      }
    },
    orderBy: { nombre: "asc" },
    take: 21
  });
  const hasMore = products.length > 20;
  const results = products.slice(0, 20).map((product) => ({
    id: product.id,
    name: product.nombre,
    codes: [...new Set(product.lotes.map((lote) => lote.codigo))],
    category: product.categoria,
    stock: product.lotes.reduce((sum, lote) => sum + lote.cantidadDisponible, 0),
    price: product.precioVenta
  }));
  return res.json({ results, hasMore });
});

router.get("/", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (_req: Request, res: Response) => {
  const lots = await prisma.lote.findMany({
    include: { medicamento: true },
    orderBy: [{ medicamento: { nombre: "asc" } }, { fechaVencimiento: "asc" }]
  });
  res.json(lots.map((lote) => ({
    id: lote.id,
    medicamentoId: lote.medicamentoId,
    medicamento: lote.medicamento.nombre,
    lote: lote.codigo,
    cantidad: lote.cantidadDisponible,
    vencimiento: lote.fechaVencimiento,
    categoria: lote.medicamento.categoria,
    precioVenta: lote.medicamento.precioVenta
  })));
});

router.get("/resumen", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (_req: Request, res: Response) => {
  const products = await prisma.medicamento.findMany({
    include: {
      lotes: {
        select: {
          id: true,
          codigo: true,
          cantidadDisponible: true,
          fechaVencimiento: true,
          precioCompra: true
        },
        orderBy: { fechaVencimiento: "asc" }
      }
    },
    orderBy: { nombre: "asc" }
  });

  res.json(products.map((product) => ({
    id: product.id,
    nombre: product.nombre,
    categoria: product.categoria,
    precioVenta: product.precioVenta,
    stockMinimo: product.stockMinimo,
    stock: product.lotes.reduce((sum, lote) => sum + lote.cantidadDisponible, 0),
    lotes: product.lotes.map((lote) => ({
      id: lote.id,
      codigo: lote.codigo,
      cantidad: lote.cantidadDisponible,
      vencimiento: lote.fechaVencimiento,
      precioCompra: lote.precioCompra
    }))
  })));
});

// Alert endpoint for stock at or below minimum or vencimiento within 30 days
router.get("/alertas", authJwt, checkRole("Administrador", "Almacenero"), async (_req: Request, res: Response) => {
  const todayInPeru = peruTodayAsUtcDate();
  const thirtyDaysFromNow = new Date(todayInPeru);
  thirtyDaysFromNow.setUTCDate(thirtyDaysFromNow.getUTCDate() + 30);

  const lowStock = await prisma.medicamento.findMany({
    include: { lotes: { where: { fechaVencimiento: { gte: todayInPeru } } } }
  });

  const nearExpiry = await prisma.lote.findMany({
    where: { fechaVencimiento: { gte: todayInPeru, lte: thirtyDaysFromNow }, cantidadDisponible: { gt: 0 } },
    include: { medicamento: true }
  });

  res.json({
    lowStock: lowStock
      .map((medicamento) => ({
        medicamento: medicamento.nombre,
        stock: medicamento.lotes.reduce((sum, lote) => sum + lote.cantidadDisponible, 0),
        stockMinimo: medicamento.stockMinimo
      }))
      .filter((medicamento) => medicamento.stock <= medicamento.stockMinimo),
    nearExpiry
  });
});

// Endpoint to register an ENTRADA movement (e.g., for a purchase receipt)
router.post("/entradas", authJwt, checkRole("Administrador", "Almacenero"), async (req: Request, res: Response) => {
  const { loteId, cantidad, precioCompra } = req.body as { loteId?: number; cantidad?: number; precioCompra?: number };

  if (typeof loteId !== "number" || !Number.isInteger(loteId)
    || typeof cantidad !== "number" || !Number.isInteger(cantidad) || cantidad <= 0
    || (precioCompra !== undefined && (typeof precioCompra !== "number" || !Number.isFinite(precioCompra) || precioCompra < 0)))
    return res.status(400).json({ error: "Missing data" });

  await prisma.$transaction(async (tx) => {
    const lote = await tx.lote.findUnique({ where: { id: loteId } });
    if (!lote) throw new Error("Lote not found");

    // Increase stock quantity
    await tx.lote.update({
      where: { id: loteId },
      data: {
        cantidadDisponible: { increment: cantidad },
        ...(precioCompra !== undefined ? { precioCompra } : {})
      }
    });

    await tx.movimientoInventario.create({
      data: {
        loteId,
        tipo: "ENTRADA",
        referencia: "Ingreso manual",
        cantidad,
        usuarioId: req.user.userId
      }
    });
  });

  res.status(201).json({ message: "Entrada registrada" });
});

// Endpoint to register a SALIDA movement (manual e.g., manual stock removal)
router.post("/salidas", authJwt, checkRole("Administrador", "Almacenero"), async (req: Request, res: Response) => {
  const { loteId, cantidad } = req.body as { loteId?: number; cantidad?: number };

  if (typeof loteId !== "number" || !Number.isInteger(loteId)
    || typeof cantidad !== "number" || !Number.isInteger(cantidad) || cantidad <= 0)
    return res.status(400).json({ error: "Missing data" });

  await prisma.$transaction(async (tx) => {
    const lote = await tx.lote.findUnique({ where: { id: loteId } });
    if (!lote) throw Object.assign(new Error("Lote not found"), { status: 404 });

    const updated = await tx.lote.updateMany({
      where: { id: loteId, cantidadDisponible: { gte: cantidad } },
      data: { cantidadDisponible: { decrement: cantidad } }
    });
    if (updated.count !== 1) {
      throw Object.assign(new Error("Insufficient stock in lote"), { status: 409 });
    }

    await tx.movimientoInventario.create({
      data: {
        loteId,
        tipo: "SALIDA",
        referencia: "Salida manual",
        cantidad,
        usuarioId: req.user.userId
      }
    });
  });

  res.status(201).json({ message: "Salida registrada" });
});

export default router;