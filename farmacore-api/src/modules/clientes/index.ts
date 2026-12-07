import { Router, Request, Response } from "express";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";
import { validateZod } from "../../middlewares/validateZod";

const prisma = new PrismaClient();
const router = Router();

function currentDateInPeru() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const clientFieldsSchema = z.object({
  nombre: z.string().trim().min(2),
  documento: z.string().trim().min(1),
  telefono: z.string().trim().nullable().optional(),
  email: z.string().trim().email().nullable().optional(),
  fechaNacimiento: z.string().date().nullable().optional()
});

const createClientSchema = clientFieldsSchema.refine(
  (client) => !client.fechaNacimiento || client.fechaNacimiento <= currentDateInPeru(),
  { message: "La fecha de nacimiento no puede ser futura", path: ["fechaNacimiento"] }
);

const updateClientSchema = clientFieldsSchema.partial()
  .refine(
  (client) => Object.keys(client).length > 0,
  { message: "Indica al menos un dato para actualizar." }
  )
  .refine(
    (client) => !client.fechaNacimiento || client.fechaNacimiento <= currentDateInPeru(),
    { message: "La fecha de nacimiento no puede ser futura", path: ["fechaNacimiento"] }
  );

function toClientData(body: z.infer<typeof createClientSchema>) {
  const { fechaNacimiento, ...clientData } = body;
  return {
    ...clientData,
    ...(fechaNacimiento !== undefined
      ? { fechaNacimiento: fechaNacimiento ? new Date(`${fechaNacimiento}T00:00:00.000Z`) : null }
      : {})
  };
}

function toClientUpdateData(body: z.infer<typeof updateClientSchema>) {
  const { fechaNacimiento, ...clientData } = body;
  return {
    ...clientData,
    ...(fechaNacimiento !== undefined
      ? { fechaNacimiento: fechaNacimiento ? new Date(`${fechaNacimiento}T00:00:00.000Z`) : null }
      : {})
  };
}

router.get("/buscar", authJwt, checkRole("Administrador", "Colaborador"), async (req: Request, res: Response) => {
  const parsedQuery = z.string().trim().max(100).optional().safeParse(req.query.q);
  if (!parsedQuery.success) {
    return res.status(400).json({ error: "El texto de búsqueda no es válido." });
  }
  const query = parsedQuery.data;
  const clients = await prisma.cliente.findMany({
    ...(query ? {
      where: {
        OR: [
          { nombre: { contains: query } },
          { documento: { contains: query } },
          { telefono: { contains: query } },
          { email: { contains: query } }
        ]
      }
    } : {}),
    orderBy: { nombre: "asc" },
    take: 21
  });
  return res.json({
    results: clients.slice(0, 20),
    hasMore: clients.length > 20
  });
});

router.get("/", authJwt, checkRole("Administrador", "Colaborador"), async (_req: Request, res: Response) => {
  const clients = await prisma.cliente.findMany({ orderBy: { nombre: "asc" } });
  res.json(clients);
});

router.post(
  "/",
  authJwt,
  checkRole("Administrador", "Colaborador"),
  validateZod(createClientSchema),
  async (req: Request, res: Response) => {
    try {
      const client = await prisma.cliente.create({ data: toClientData(req.body) });
      return res.status(201).json(client);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return res.status(409).json({ error: "Ya existe un cliente con ese documento." });
      }
      throw error;
    }
  }
);

router.patch(
  "/:id",
  authJwt,
  checkRole("Administrador", "Colaborador"),
  validateZod(updateClientSchema),
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ error: "El ID del cliente no es válido." });
    }

    try {
      const client = await prisma.cliente.update({
        where: { id },
        data: toClientUpdateData(req.body)
      });
      return res.json(client);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return res.status(409).json({ error: "Ya existe un cliente con ese documento." });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        return res.status(404).json({ error: "Cliente no encontrado." });
      }
      throw error;
    }
  }
);

export default router;
