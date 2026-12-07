import { Request, Response, NextFunction } from "express";

export default function errorHandler(
  err: Error & { status?: number; type?: string },
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const status = err.status ?? (err.type === "entity.too.large" ? 413 : err.type === "entity.parse.failed" ? 400 : 500);
  console.error(JSON.stringify({
    event: "api-request-failed",
    requestId: req.requestId,
    status,
    message: err.message
  }));
  res.status(status).json({
    error: status >= 500 ? "Internal Server Error" : err.message || "Invalid request",
    requestId: req.requestId
  });
}
