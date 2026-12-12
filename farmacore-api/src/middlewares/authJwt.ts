import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config";

export function authJwt(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid token", requestId: req.requestId });
  }
  const token = header.slice("Bearer ".length);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (typeof payload === "string" || typeof payload.userId !== "number" || typeof payload.rol !== "string") {
      return res.status(401).json({ error: "Invalid token", requestId: req.requestId });
    }
    const debeCambiarClave = payload.debeCambiarClave === true;
    req.user = {
      userId: payload.userId,
      rol: payload.rol,
      debeCambiarClave
    };
    const changingPassword = req.method === "POST" && req.path === "/cambiar-clave";
    const checkingOwnCaja = req.method === "GET" && req.baseUrl.endsWith("/caja") && req.path === "/status";
    if (debeCambiarClave && !changingPassword && !checkingOwnCaja) {
      return res.status(403).json({
        error: "Debes cambiar tu contraseña antes de continuar.",
        code: "PASSWORD_CHANGE_REQUIRED",
        requestId: req.requestId
      });
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid token", requestId: req.requestId });
  }
}
