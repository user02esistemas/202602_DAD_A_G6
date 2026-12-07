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
    req.user = {
      userId: payload.userId,
      rol: payload.rol
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid token", requestId: req.requestId });
  }
}
