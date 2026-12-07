import { Request, Response, NextFunction } from "express";
import { ZodError, ZodSchema } from "zod";

export function validateZod(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: error.issues, requestId: req.requestId });
      }
      next(error);
    }
  };
}
