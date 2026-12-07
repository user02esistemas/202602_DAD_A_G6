import { NextFunction, Request, Response } from "express";

const windowMs = 60_000;
const maximumAttempts = 8;
const attemptsByAddress = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimit(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  for (const [address, entry] of attemptsByAddress) {
    if (entry.resetAt <= now) attemptsByAddress.delete(address);
  }

  const address = req.ip ?? req.socket.remoteAddress ?? "unknown";
  const current = attemptsByAddress.get(address);
  if (current && current.count >= maximumAttempts) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((current.resetAt - now) / 1000))));
    return res.status(429).json({ error: "Demasiados intentos de inicio de sesión. Intenta de nuevo en un minuto." });
  }

  const entry = current ?? { count: 0, resetAt: now + windowMs };
  entry.count += 1;
  attemptsByAddress.set(address, entry);
  if (attemptsByAddress.size > 10_000) {
    const oldestAddress = attemptsByAddress.keys().next().value;
    if (oldestAddress) attemptsByAddress.delete(oldestAddress);
  }

  res.once("finish", () => {
    if (res.statusCode < 400) attemptsByAddress.delete(address);
  });
  next();
}
