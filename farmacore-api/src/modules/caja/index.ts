import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";

const prisma = new PrismaClient();
const router = Router();

async function getCajaSummary(cajaId: number, openedAt: Date, closedAt = new Date()) {
  const sales = await prisma.venta.findMany({
    where: { cajaId, createdAt: { gte: openedAt, lte: closedAt } },
    select: {
      total: true,
      gananciaReal: true,
      detalles: { select: { cantidad: true } }
    }
  });
  return {
    cantidadVentas: sales.length,
    unidadesVendidas: sales.reduce(
      (sum, sale) => sum + sale.detalles.reduce((units, detail) => units + detail.cantidad, 0),
      0
    ),
    totalVentas: sales.reduce((sum, sale) => sum + sale.total, 0),
    gananciaReal: sales.reduce((sum, sale) => sum + sale.gananciaReal, 0)
  };
}

// Open Caja
router.post("/abrir", authJwt, checkRole("Administrador", "Colaborador"), async (req: Request, res: Response) => {
  const { montoApertura } = req.body as { montoApertura?: number };
  if (typeof montoApertura !== "number" || !Number.isFinite(montoApertura) || montoApertura < 0)
    return res.status(400).json({ error: "Invalid apertura amount" });

  // Check existing open caja for this user
  const userId = req.user.userId;
  const caja = await prisma.$transaction(async (tx) => {
    const existing = await tx.caja.findFirst({ where: { userId, estado: "OPEN" } });
    if (existing) return null;
    return tx.caja.create({
      data: { userId, apertura: montoApertura, estado: "OPEN" }
    });
  }, { isolationLevel: "Serializable" });
  if (!caja) return res.status(409).json({ error: "Caja already opened" });
  res.status(201).json({
    id: caja.id,
    apertura: caja.apertura,
    openedAt: caja.openedAt,
    cantidadVentas: 0,
    unidadesVendidas: 0,
    totalVentas: 0,
    gananciaReal: 0
  });
});

// Get status of current user's open Caja
router.get("/status", authJwt, checkRole("Administrador", "Colaborador"), async (req: Request, res: Response) => {
  const caja = await prisma.caja.findFirst({
    where: { userId: req.user.userId, estado: "OPEN" }
  });
  if (!caja) return res.status(404).json({ error: "No open caja" });
  res.json({ ...caja, ...(await getCajaSummary(caja.id, caja.openedAt)) });
});

// Close Caja
router.post("/:id/cerrar", authJwt, checkRole("Administrador", "Colaborador"), async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid ID" });
  const caja = await prisma.caja.findUnique({ where: { id } });
  if (!caja) return res.status(404).json({ error: "Caja not found" });
  if (caja.userId !== req.user.userId)
    return res.status(403).json({ error: "Not your caja" });
  if (caja.estado === "CLOSED")
    return res.status(400).json({ error: "Caja already closed" });

  const closedAt = new Date();
  const summary = await prisma.$transaction(async (tx) => {
    const sales = await tx.venta.findMany({
      where: { cajaId: id, createdAt: { gte: caja.openedAt, lte: closedAt } },
      select: {
        total: true,
        gananciaReal: true,
        detalles: { select: { cantidad: true } }
      }
    });
    const closed = await tx.caja.update({
      where: { id },
      data: { estado: "CLOSED", closedAt }
    });
    return {
      cantidadVentas: sales.length,
      unidadesVendidas: sales.reduce(
        (sum, sale) => sum + sale.detalles.reduce((units, detail) => units + detail.cantidad, 0), 0
      ),
      totalVentas: sales.reduce((sum, sale) => sum + sale.total, 0),
      gananciaReal: sales.reduce((sum, sale) => sum + sale.gananciaReal, 0),
      closedAt: closed.closedAt
    };
  });
  res.json(summary);
});

export default router;