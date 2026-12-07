import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import test from "node:test";
import { loginRateLimit } from "./loginRateLimit";

test("login rate limiter blocks the ninth failed attempt in a minute", async () => {
  const app = express();
  app.post("/login", loginRateLimit, (_req, res) => res.sendStatus(401));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 9; attempt += 1) {
      const response = await fetch(`http://127.0.0.1:${address.port}/login`, { method: "POST" });
      statuses.push(response.status);
      if (attempt === 8) assert.ok(Number(response.headers.get("Retry-After")) >= 1);
    }
    assert.deepEqual(statuses, [401, 401, 401, 401, 401, 401, 401, 401, 429]);
  } finally {
    server.close();
    await once(server, "close");
  }
});
