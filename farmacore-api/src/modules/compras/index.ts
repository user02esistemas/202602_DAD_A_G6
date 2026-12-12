import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";

const prisma = new PrismaClient();
const router = Router();
const purchaseItemsSchema = z.array(z.object({
  medicamentoId: z.number().int().positive(),
  cantidad: z.number().int().positive(),
  precioCompra: z.number().finite().nonnegative(),
  fechaVencimiento: z.string().datetime()
})).min(1).max(100);

router.get("/catalogos", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (_req: Request, res: Response) => {
  const [proveedores, medicamentos] = await Promise.all([
    prisma.proveedor.findMany({ orderBy: { nombre: "asc" } }),
    prisma.medicamento.findMany({
      include: {
        lotes: {
          where: { cantidadDisponible: { gt: 0 } },
          select: { cantidadDisponible: true }
        }
      },
      orderBy: { nombre: "asc" }
    })
  ]);
  res.json({
    proveedores,
    medicamentos: medicamentos.map((medicamento) => ({
      id: medicamento.id,
      nombre: medicamento.nombre,
      categoria: medicamento.categoria,
      precioVenta: medicamento.precioVenta,
      stockMinimo: medicamento.stockMinimo,
      stock: medicamento.lotes.reduce((sum, lote) => sum + lote.cantidadDisponible, 0)
    }))
  });
});

router.get("/recomendaciones", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (_req: Request, res: Response) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const expiryLimit = new Date(today);
  expiryLimit.setUTCDate(expiryLimit.getUTCDate() + 30);

  const [medicamentos, lotesPorVencer] = await Promise.all([
    prisma.medicamento.findMany({
      include: { lotes: { select: { cantidadDisponible: true, fechaVencimiento: true } } }
    }),
    prisma.lote.findMany({
      where: {
        cantidadDisponible: { gt: 0 },
        fechaVencimiento: { gte: today, lte: expiryLimit }
      },
      include: { medicamento: { select: { id: true, nombre: true, categoria: true } } },
      orderBy: { fechaVencimiento: "asc" }
    })
  ]);

  const stockBajo = medicamentos
    .map((medicamento) => {
      const stock = medicamento.lotes
        .filter((lote) => lote.fechaVencimiento >= today)
        .reduce((sum, lote) => sum + lote.cantidadDisponible, 0);
      return {
        medicamentoId: medicamento.id,
        medicamento: medicamento.nombre,
        categoria: medicamento.categoria,
        stock,
        stockMinimo: medicamento.stockMinimo,
        cantidadSugerida: Math.max(medicamento.stockMinimo * 2 - stock, medicamento.stockMinimo)
      };
    })
    .filter((medicamento) => medicamento.stock <= medicamento.stockMinimo)
    .sort((a, b) => a.stock - b.stock);

  res.json({
    stockBajo,
    porVencer: lotesPorVencer.map((lote) => ({
      medicamentoId: lote.medicamento.id,
      medicamento: lote.medicamento.nombre,
      categoria: lote.medicamento.categoria,
      lote: lote.codigo,
      cantidad: lote.cantidadDisponible,
      vencimiento: lote.fechaVencimiento,
      diasRestantes: Math.ceil((lote.fechaVencimiento.getTime() - today.getTime()) / 86_400_000)
    }))
  });
});

router.get("/", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (req: Request, res: Response) => {
  const pedidos = await prisma.pedidoProveedor.findMany({
    where: req.user.rol === "Colaborador" ? { usuarioId: req.user.userId } : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      proveedor: true,
      usuario: { select: { nombre: true, username: true } },
      detalles: { include: { medicamento: true } }
    }
  });
  res.json(pedidos);
});

router.post("/", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (req: Request, res: Response) => {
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

  const pedido = await prisma.$transaction(async (tx) => {
    const created = await tx.pedidoProveedor.create({
      data: {
        proveedorId,
        usuarioId: req.user.userId,
        estado: req.user.rol === "Colaborador" ? "SUGERIDO" : "PENDIENTE",
        detalles: {
          create: items.map((item) => ({
            medicamentoId: item.medicamentoId,
            cantidad: item.cantidad,
            precioCompra: item.precioCompra,
            fechaVencimiento: new Date(item.fechaVencimiento)
          }))
        }
      }
    });
    return tx.pedidoProveedor.update({
      where: { id: created.id },
      data: { numero: `C-${String(created.id).padStart(8, "0")}` },
      include: {
        detalles: { include: { medicamento: true } },
        proveedor: true,
        usuario: { select: { nombre: true, username: true } }
      }
    });
  });
  res.status(201).json(pedido);
});

router.patch("/:id/aprobar", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "ID de compra no válido." });

  const updatedCount = await prisma.pedidoProveedor.updateMany({
    where: { id, estado: "SUGERIDO" },
    data: { estado: "APROBADO" }
  });
  if (updatedCount.count !== 1) {
    const pedido = await prisma.pedidoProveedor.findUnique({ where: { id }, select: { id: true } });
    if (!pedido) return res.status(404).json({ error: "Compra no encontrada." });
    return res.status(409).json({ error: "Solo se pueden aprobar sugerencias pendientes." });
  }
  const approved = await prisma.pedidoProveedor.findUniqueOrThrow({
    where: { id },
    include: {
      proveedor: true,
      usuario: { select: { nombre: true, username: true } },
      detalles: { include: { medicamento: true } }
    }
  });
  res.json(approved);
});

router.patch("/:id/sugerencia", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "ID de compra no válido." });
  const parsed = z.object({
    proveedorId: z.number().int().positive(),
    items: purchaseItemsSchema
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Los datos de la sugerencia no son válidos.", details: parsed.error.issues });
  }

  const [provider, medicines] = await Promise.all([
    prisma.proveedor.findUnique({ where: { id: parsed.data.proveedorId }, select: { id: true } }),
    prisma.medicamento.findMany({
      where: { id: { in: parsed.data.items.map((item) => item.medicamentoId) } },
      select: { id: true }
    })
  ]);
  if (!provider) return res.status(404).json({ error: "Proveedor no encontrado." });
  if (new Set(medicines.map((item) => item.id)).size !== new Set(parsed.data.items.map((item) => item.medicamentoId)).size) {
    return res.status(400).json({ error: "Uno o más productos no existen." });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.pedidoProveedor.updateMany({
      where: { id, estado: "SUGERIDO" },
      data: { proveedorId: parsed.data.proveedorId }
    });
    if (changed.count !== 1) return null;
    await tx.detallePedido.deleteMany({ where: { pedidoId: id } });
    for (const item of parsed.data.items) {
      await tx.detallePedido.create({
        data: {
          pedidoId: id,
          medicamentoId: item.medicamentoId,
          cantidad: item.cantidad,
          precioCompra: item.precioCompra,
          fechaVencimiento: new Date(item.fechaVencimiento)
        }
      });
    }
    return tx.pedidoProveedor.findUniqueOrThrow({
      where: { id },
      include: {
        proveedor: true,
        usuario: { select: { nombre: true, username: true } },
        detalles: { include: { medicamento: true } }
      }
    });
  }, { isolationLevel: "Serializable" });
  if (!updated) {
    const suggestion = await prisma.pedidoProveedor.findUnique({ where: { id }, select: { id: true } });
    if (!suggestion) return res.status(404).json({ error: "Compra no encontrada." });
    return res.status(409).json({ error: "Solo se pueden modificar sugerencias pendientes." });
  }
  res.json(updated);
});

router.patch("/:id/anular", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "ID de compra no válido." });
  const updatedCount = await prisma.pedidoProveedor.updateMany({
    where: { id, estado: "SUGERIDO" },
    data: { estado: "ANULADO" }
  });
  if (updatedCount.count !== 1) {
    const suggestion = await prisma.pedidoProveedor.findUnique({ where: { id }, select: { id: true } });
    if (!suggestion) return res.status(404).json({ error: "Compra no encontrada." });
    return res.status(409).json({ error: "Solo se pueden anular sugerencias pendientes." });
  }
  const cancelled = await prisma.pedidoProveedor.findUniqueOrThrow({
    where: { id },
    include: {
      proveedor: true,
      usuario: { select: { nombre: true, username: true } },
      detalles: { include: { medicamento: true } }
    }
  });
  res.json(cancelled);
});

router.get("/:id/kardex", authJwt, checkRole("Administrador", "Almacenero", "Colaborador"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "ID de compra no válido." });

  const pedido = await prisma.pedidoProveedor.findUnique({
    where: { id },
    include: {
      proveedor: true,
      detalles: { include: { medicamento: true } }
    }
  });
  if (!pedido) return res.status(404).json({ error: "Compra no encontrada." });
  if (req.user.rol === "Colaborador" && pedido.usuarioId !== req.user.userId) {
    return res.status(403).json({ error: "No puedes consultar esta compra." });
  }
  if (pedido.estado !== "RECIBIDO") {
    return res.status(409).json({ error: "La compra debe recibirse antes de consultar su Kardex." });
  }

  const movimientos = await prisma.movimientoInventario.findMany({
    where: { referencia: `Pedido ${pedido.numero ?? pedido.id}` },
    include: {
      lote: { include: { medicamento: true } },
      usuario: { select: { nombre: true, username: true } }
    },
    orderBy: { fecha: "asc" }
  });
  res.json({
    compra: {
      id: pedido.id,
      numero: pedido.numero,
      proveedor: pedido.proveedor.nombre,
      estado: pedido.estado,
      detalles: pedido.detalles
    },
    movimientos: movimientos.map((movimiento) => ({
      id: movimiento.id,
      fecha: movimiento.fecha,
      tipo: movimiento.tipo,
      referencia: movimiento.referencia,
      lote: movimiento.lote.codigo,
      producto: movimiento.lote.medicamento.nombre,
      entrada: movimiento.cantidad,
      salida: 0,
      usuario: movimiento.usuario.nombre,
      username: movimiento.usuario.username
    }))
  });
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
    if (pedido.estado === "SUGERIDO") return { error: "needs_approval" as const };
    if (pedido.estado !== "PENDIENTE" && pedido.estado !== "APROBADO") return { error: "already_received" as const };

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
      error: received.error === "not_found"
        ? "Order not found"
        : received.error === "needs_approval"
          ? "La sugerencia debe ser aprobada por un administrador."
          : "Order already received"
    });
  }
  res.json(received.pedido);
});

export default router;
