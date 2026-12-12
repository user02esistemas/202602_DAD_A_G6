import { randomUUID } from "node:crypto";
import { NextFunction, Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user: { userId: number; rol: string; debeCambiarClave: boolean };
    }
  }
}

export function requestContext(req: Request, res: Response, next: NextFunction) {
  const incomingId = req.header("X-Request-Id");
  req.requestId = incomingId && /^[A-Za-z0-9._-]{1,64}$/.test(incomingId)
    ? incomingId
    : randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}
