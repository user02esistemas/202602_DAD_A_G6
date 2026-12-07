import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";

const prisma = new PrismaClient();
const router = Router();

router.get("/catalogos", authJwt, checkRole("Administrador", "Almacenero"), async (_req: Request, res: Response) => {
  const [proveedores, medicamentos] = await Promise.all([
    prisma.proveedor.findMany({ orderBy: { nombre: "asc" } }),
    prisma.medicamento.findMany({ orderBy: { nombre: "asc" } })
  ]);
  res.json({ proveedores, medicamentos });
});

router.get("/", authJwt, checkRole("Administrador", "Almacenero"), async (_req: Request, res: Response) => {
  const pedidos = await prisma.pedidoProveedor.findMany({
    orderBy: { createdAt: "desc" },
    include: { proveedor: true, detalles: { include: { medicamento: true } } }
  });
  res.json(pedidos);
});

router.post("/", authJwt, checkRole("Administrador", "Almacenero"), async (req: Request, res: Response) => {
  const { proveedorId, items } = req.body as {
    proveedorId?: number;
    items?: Array<{ medicamentoId: number; cantidad: number; precioCompra: number; fechaVencimiento: string }>;
  };
  if (typeof proveedorId !== "number" || !Number.isInteger(proveedorId) || !Array.isArray(items) || items.length === 0
    || items.some((item) => !Number.isInteger(item.medicamentoId)
      || !Number.isInteger(item.cantidad) || item.cantidad <= 0
      || !Number.isFinite(item.precioCompra) || item.precioCompra < 0
      || Number.isNaN(Date.parse(item.fechaVencimiento)))) {
    return res.status(400).json({ error: "Invalid purchase order data" });
  }

  const proveedor = await prisma.proveedor.findUnique({ where: { id: proveedorId } });
  if (!proveedor) return res.status(404).json({ error: "Proveedor not found" });
  const medicamentos = await prisma.medicamento.findMany({
    where: { id: { in: items.map((item) => item.medicamentoId) } },
    select: { id: true }
  });
  if (new Set(medicamentos.map((item) => item.id)).size !== new Set(items.map((item) => item.medicamentoId)).size) {
    return res.status(400).json({ error: "One or more medicines do not exist" });
  }

  const pedido = await prisma.pedidoProveedor.create({
    data: {
      proveedorId,
      detalles: {
        create: items.map((item) => ({
          medicamentoId: item.medicamentoId,
          cantidad: item.cantidad,
          precioCompra: item.precioCompra,
          fechaVencimiento: new Date(item.fechaVencimiento)
        }))
      }
    },
    include: { detalles: true, proveedor: true }
  });
  res.status(201).json(pedido);
});

router.patch("/:id/recibir", authJwt, checkRole("Administrador", "Almacenero"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid order ID" });
  const userId = req.user.userId;

  const received = await prisma.$transaction(async (tx) => {
    const pedido = await tx.pedidoProveedor.findUnique({
      where: { id },
      include: { detalles: true }
    });
    if (!pedido) return { error: "not_found" as const };
    if (pedido.estado !== "PENDIENTE") return { error: "already_received" as const };

    for (const detalle of pedido.detalles) {
      const codigo = `PED-${pedido.id}-${detalle.id}`;
      const lote = await tx.lote.create({
        data: {
          codigo,
          medicamentoId: detalle.medicamentoId,
          cantidadDisponible: detalle.cantidad,
          precioCompra: detalle.precioCompra,
          fechaVencimiento: detalle.fechaVencimiento
        }
      });
      await tx.movimientoInventario.create({
        data: {
          loteId: lote.id,
          tipo: "ENTRADA",
          referencia: `Pedido ${pedido.numero ?? pedido.id}`,
          cantidad: detalle.cantidad,
          usuarioId: userId
        }
      });
    }

    return {
      pedido: await tx.pedidoProveedor.update({
        where: { id },
        data: { estado: "RECIBIDO" },
        include: { proveedor: true, detalles: true }
      })
    };
  }, { isolationLevel: "Serializable" });

  if ("error" in received) {
    const status = received.error === "not_found" ? 404 : 409;
    return res.status(status).json({
      error: received.error === "not_found" ? "Order not found" : "Order already received"
    });
  }
  res.json(received.pedido);
});

export default router;
