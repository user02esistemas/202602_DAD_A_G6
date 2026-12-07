import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { JWT_SECRET } from "../../config";
import { validateZod } from "../../middlewares/validateZod";
import { loginRateLimit } from "../../middlewares/loginRateLimit";
import * as z from "zod";

const prisma = new PrismaClient();
const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200)
}).strict();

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
    const token = jwt.sign(
      { userId: user.id, rol: user.rol.name },
      JWT_SECRET,
      { expiresIn: "1h" }
    );
    res.json({
      token,
      user: { id: user.id, username: user.username, nombre: user.nombre, role: user.rol.name }
    });
  }
);

export default router;