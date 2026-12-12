import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { JWT_SECRET } from "../../config";
import { validateZod } from "../../middlewares/validateZod";
import { loginRateLimit } from "../../middlewares/loginRateLimit";
import { authJwt } from "../../middlewares/authJwt";
import * as z from "zod";

const prisma = new PrismaClient();
const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200)
}).strict();
const changePasswordSchema = z.object({
  nuevaClave: z.string().min(12).max(200)
}).strict();

function createToken(user: { id: number; username: string; nombre: string; rol: { name: string }; debeCambiarClave: boolean }) {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      nombre: user.nombre,
      rol: user.rol.name,
      debeCambiarClave: user.debeCambiarClave
    },
    JWT_SECRET,
    { expiresIn: "1h" }
  );
}

router.post(
  "/login",
  loginRateLimit,
  validateZod(loginSchema),
  async (req, res) => {
    const { username, password } = req.body;
    const user = await prisma.usuario.findUnique({ where: { username }, include: { rol: true }});
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = createToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        nombre: user.nombre,
        role: user.rol.name,
        debeCambiarClave: user.debeCambiarClave
      }
    });
  }
);

router.post("/cambiar-clave", authJwt, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "La nueva contraseña debe tener entre 12 y 200 caracteres.",
      details: parsed.error.issues
    });
  }
  const user = await prisma.usuario.findUnique({
    where: { id: req.user.userId },
    include: { rol: true }
  });
  if (!user) return res.status(404).json({ error: "Usuario no encontrado." });
  if (await bcrypt.compare(parsed.data.nuevaClave, user.passwordHash)) {
    return res.status(400).json({ error: "La nueva contraseña debe ser diferente a la temporal." });
  }

  const updatedUser = await prisma.usuario.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(parsed.data.nuevaClave, 10),
      debeCambiarClave: false
    },
    include: { rol: true }
  });
  const token = createToken(updatedUser);
  res.json({
    token,
    user: {
      id: updatedUser.id,
      username: updatedUser.username,
      nombre: updatedUser.nombre,
      role: updatedUser.rol.name,
      debeCambiarClave: false
    }
  });
});

export default router;