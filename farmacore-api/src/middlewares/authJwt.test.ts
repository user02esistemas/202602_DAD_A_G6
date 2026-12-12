import assert from "node:assert/strict";
import { once } from "node:events";
import express, { Router } from "express";
import jwt from "jsonwebtoken";
import test from "node:test";
import { JWT_SECRET } from "../config";
import { authJwt } from "./authJwt";

test("user required to change password can only check their caja status", async () => {
  const app = express();
  const cajaRoutes = Router();
  const token = jwt.sign({
    userId: 1,
    username: "temporary-user",
    rol: "Colaborador",
    debeCambiarClave: true
  }, JWT_SECRET);

  cajaRoutes.get("/status", authJwt, (_req, res) => res.sendStatus(204));
  cajaRoutes.post("/status", authJwt, (_req, res) => res.sendStatus(204));
  app.use("/api/v1/caja", cajaRoutes);
  app.get("/api/v1/ventas", authJwt, (_req, res) => res.sendStatus(204));

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/api/v1`;
  const headers = { Authorization: `Bearer ${token}` };

  try {
    const statusCheck = await fetch(`${endpoint}/caja/status`, { headers });
    const salesRequest = await fetch(`${endpoint}/ventas`, { headers });
    const statusMutation = await fetch(`${endpoint}/caja/status`, { method: "POST", headers });

    assert.equal(statusCheck.status, 204);
    assert.equal(salesRequest.status, 403);
    assert.equal(statusMutation.status, 403);
  } finally {
    server.close();
    await once(server, "close");
  }
});
