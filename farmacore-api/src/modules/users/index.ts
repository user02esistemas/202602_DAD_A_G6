import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { authJwt } from "../../middlewares/authJwt";
import { checkRole } from "../../middlewares/checkRole";
import * as bcrypt from "bcryptjs";
import { z } from "zod";

const prisma = new PrismaClient();
const router = Router();

const createUserSchema = z.object({
  username: z.string().trim().min(3).max(100),
  password: z.string().min(12).max(200),
  role: z.enum(["Administrador", "Colaborador", "Almacenero"]),
  nombre: z.string().trim().min(1).max(200).optional()
}).strict();

const updateUserSchema = z.object({
  username: z.string().trim().min(3).max(100).optional(),
  password: z.string().min(12).max(200).optional(),
  role: z.enum(["Administrador", "Colaborador", "Almacenero"]).optional(),
  nombre: z.string().trim().min(1).max(200).optional()
}).strict();

// List users (admin only)
router.get("/", authJwt, checkRole("Administrador"), async (_req: Request, res: Response) => {
  const users = await prisma.usuario.findMany({ include: { rol: true } });
  res.json(users.map(u => ({
    id: u.id,
    username: u.username,
    nombre: u.nombre,
    role: u.rol.name,
    debeCambiarClave: u.debeCambiarClave
  })));
});

// Create user (admin only)
router.post("/", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Datos de usuario no válidos.", details: parsed.error.issues });
  }
  const { username, password, role, nombre } = parsed.data;

  const existing = await prisma.usuario.findUnique({ where: { username } });
  if (existing) return res.status(409).json({ error: "Username already taken" });

  const rol = await prisma.rol.findUnique({ where: { name: role } });
  if (!rol) return res.status(400).json({ error: "Invalid role" });

  const hash = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.usuario.create({
      data: {
        username,
        nombre: nombre?.trim() || username,
        passwordHash: hash,
        debeCambiarClave: true,
        rolId: rol.id
      }
    });
    res.status(201).json({
      id: user.id,
      username: user.username,
      nombre: user.nombre,
      role,
      debeCambiarClave: true
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return res.status(409).json({ error: "El nombre de usuario ya está registrado." });
    }
    throw error;
  }
});

// Update user (admin only)
router.put("/:id", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid user ID" });

  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Datos de usuario no válidos.", details: parsed.error.issues });
  }
  const { username, password, role, nombre } = parsed.data;
  const updateData: {
    username?: string;
    nombre?: string;
    passwordHash?: string;
    rolId?: number;
    debeCambiarClave?: boolean;
  } = {};
  if (username) updateData.username = username;
  if (nombre) updateData.nombre = nombre;
  if (password) {
    updateData.passwordHash = await bcrypt.hash(password, 10);
    updateData.debeCambiarClave = true;
  }
  if (role) {
    const rol = await prisma.rol.findUnique({ where: { name: role } });
    if (!rol) return res.status(400).json({ error: "Invalid role" });
    updateData.rolId = rol.id;
  }

  if (Object.keys(updateData).length === 0)
    return res.status(400).json({ error: "No fields to update" });

  try {
    const user = await prisma.usuario.update({ where: { id }, data: updateData });
    const roleName = (await prisma.rol.findUnique({ where: { id: user.rolId } }))?.name;
    res.json({ id: user.id, username: user.username, role: roleName });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return res.status(404).json({ error: "User not found" });
    }
    throw error;
  }
});

// Delete user (admin only)
router.delete("/:id", authJwt, checkRole("Administrador"), async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid user ID" });

  try {
    await prisma.usuario.delete({ where: { id } });
    res.sendStatus(204);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return res.status(404).json({ error: "User not found" });
    }
    throw error;
  }
});

export default router;