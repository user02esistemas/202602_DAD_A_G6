import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import app from "./documentosApi";
import { emitirDocumentoLocal } from "./documentosClient";

test("local document API returns a deterministic, explicitly simulated result", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/api/v1/comprobantes`;
  const body = {
    ventaId: 71,
    numero: "B001-00000071",
    tipo: "BOLETA",
    fechaVenta: "2026-12-06T10:00:00.000Z",
    total: 20,
    cliente: null,
    detalles: [{
      medicamentoId: 3,
      nombre: "Producto de prueba",
      cantidad: 2,
      subtotal: 20
    }]
  };

  try {
    const request = () => fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": "venta:71" },
      body: JSON.stringify(body)
    });
    const first = await request();
    const firstBody = await first.json() as { estadoEmision: string; codigoVerificacion: string; mensajeEmision: string };
    const second = await request();
    const secondBody = await second.json() as typeof firstBody;

    assert.equal(first.status, 200);
    assert.equal(firstBody.estadoEmision, "SIMULADO_ACEPTADO");
    assert.match(firstBody.codigoVerificacion, /^[a-f0-9]{64}$/);
    assert.equal(firstBody.codigoVerificacion, secondBody.codigoVerificacion);
    assert.match(firstBody.mensajeEmision, /No tiene validez tributaria/);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("local document API rejects mismatched invoices, totals, and idempotency keys", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/api/v1/comprobantes`;
  const baseBody = {
    ventaId: 72,
    numero: "B001-00000072",
    tipo: "BOLETA",
    fechaVenta: "2026-12-06T10:00:00.000Z",
    total: 10,
    cliente: null,
    detalles: [{
      medicamentoId: 3,
      nombre: "Producto de prueba",
      cantidad: 1,
      subtotal: 10
    }]
  };

  try {
    const request = (body: object, key: string) => fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body)
    });
    const wrongKey = await request(baseBody, "venta:73");
    assert.equal(wrongKey.status, 400);

    const badTotal = await request({ ...baseBody, total: 11 }, "venta:72");
    assert.equal(badTotal.status, 400);

    const invoice = await request({
      ...baseBody,
      tipo: "FACTURA",
      numero: "F001-00000072",
      cliente: { nombre: "Cliente", documento: "12345678" }
    }, "venta:72");
    assert.equal(invoice.status, 400);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("document client refuses to send sale data to a non-loopback host", async () => {
  const previousUrl = process.env.DOCUMENTOS_API_URL;
  process.env.DOCUMENTOS_API_URL = "https://example.com";
  try {
    await assert.rejects(emitirDocumentoLocal({
      ventaId: 1,
      numero: "B001-00000001",
      tipo: "BOLETA",
      fechaVenta: new Date("2026-12-06T10:00:00.000Z"),
      total: 1,
      cliente: null,
      detalles: [{ medicamentoId: 1, nombre: "Producto", cantidad: 1, subtotal: 1 }]
    }), /loopback/);
  } finally {
    if (previousUrl === undefined) delete process.env.DOCUMENTOS_API_URL;
    else process.env.DOCUMENTOS_API_URL = previousUrl;
  }
});
