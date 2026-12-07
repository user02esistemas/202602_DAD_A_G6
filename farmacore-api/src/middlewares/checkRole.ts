import { Request, Response, NextFunction } from "express";

export function checkRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.rol)) {
      return res.status(403).json({ error: "Forbidden", requestId: req.requestId });
    }
    next();
  };
}
