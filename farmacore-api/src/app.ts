import "express-async-errors";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { Router } from "express";

import authRouter from "./modules/auth";
import usersRouter from "./modules/users";
import cajaRouter from "./modules/caja";
import ventasRouter from "./modules/ventas";
import inventarioRouter from "./modules/inventario";
import comprasRouter from "./modules/compras";
import reportesRouter from "./modules/reportes";
import clientesRouter from "./modules/clientes";

import errorHandler from "./middlewares/errorHandler";
import healthRouter from "./modules/health";
import { PORT } from "./config";
import { requestContext } from "./middlewares/requestContext";

dotenv.config();

const app = express();
const api = Router();
const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:5183,http://localhost:5184")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedLocalPorts = new Set(
  allowedOrigins.flatMap((origin) => {
    try {
      const url = new URL(origin);
      return ["localhost", "127.0.0.1"].includes(url.hostname) ? [`${url.protocol}//${url.port}`] : [];
    } catch {
      return [];
    }
  })
);

app.disable("x-powered-by");
app.use(requestContext);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    try {
      const url = new URL(origin);
      if (["localhost", "127.0.0.1"].includes(url.hostname) && allowedLocalPorts.has(`${url.protocol}//${url.port}`)) {
        return callback(null, true);
      }
    } catch {
      return callback(Object.assign(new Error("Origin is not allowed."), { status: 403 }));
    }
    return callback(Object.assign(new Error("Origin is not allowed."), { status: 403 }));
  },
  exposedHeaders: ["X-API-Version", "X-Request-Id"],
  maxAge: 600
}));
app.use(express.json({ limit: "1mb" }));
app.use("/api", (_req, res, next) => {
  res.setHeader("X-API-Version", "1");
  res.setHeader("Cache-Control", "no-store");
  next();
});

api.use("/auth", authRouter);
api.use("/health", healthRouter);

api.use("/users", usersRouter);
api.use("/caja", cajaRouter);
api.use("/ventas", ventasRouter);
api.use("/inventario", inventarioRouter);
api.use("/compras", comprasRouter);
api.use("/reportes", reportesRouter);
api.use("/clientes", clientesRouter);
app.use("/api/v1", api);
app.use("/api", api);

// Error handling middleware must be last
app.use(errorHandler);

if (require.main === module) {
  const host = process.env.HOST ?? "127.0.0.1";
  app.listen(PORT, host, () => {
    console.log(`FarmaCore API listening on http://${host}:${PORT}`);
  });
}

export default app;