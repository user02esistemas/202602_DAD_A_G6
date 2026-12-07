# FarmaCore API

Backend REST para el sistema distribuido de farmacia del curso. Usa Express,
TypeScript, Prisma y SQL Server; web e Ionic comparten el contrato `/api/v1` (el alias
`/api` se conserva).

## Inicio local

1. Copia `.env.example` a `.env` y configura `DATABASE_URL` y un `JWT_SECRET` aleatorio
   de al menos 32 caracteres. El secreto breve que se tolera en desarrollo solo genera
   una advertencia; en producción la API no inicia con un secreto débil.
2. Desde la raíz, inicia SQL Server con `docker compose up -d`.
3. En una base que ya contiene datos, crea antes un respaldo verificado con
   `.\scripts\backup-database.ps1`.
4. Genera el cliente y sincroniza el esquema:

   ```powershell
   npm run db:generate
   npm run db:push
   ```

5. Inicia en terminales separadas el servicio de documentos de prueba y la API:

   ```powershell
   npm run documents-dev
   npm run dev
   ```

   El servicio de documentos escucha solo en `127.0.0.1:4011`; la API principal escucha
   por defecto en `127.0.0.1:4010`. `.\scripts\start-all.ps1` inicia todos los servicios
   locales.

## Endpoints del curso

- `GET /api/v1/health`: estado de la API principal.
- `POST /api/v1/auth/login`: autenticación JWT con limitación local de intentos.
- `POST /api/v1/ventas`: venta transaccional, descuento FEFO y clave opcional
  `Idempotency-Key`; el cliente web la envía automáticamente.
- `POST /api/v1/ventas/:id/comprobante/reintentar`: reintenta un comprobante pendiente.
- `GET /health` y `POST /api/v1/comprobantes` en el puerto 4011: API interna que valida
  y simula documentos; no tiene validez tributaria y no requiere ni usa servicios de
  terceros.

El servicio simulado devuelve `SIMULADO_ACEPTADO` y una huella SHA-256 reproducible.
Si el servicio está detenido, la venta queda guardada y el comprobante pasa a
`PENDIENTE` para permitir reintentos, sin duplicar la venta.

Ejecuta `npm test` para las pruebas unitarias de inventario, descuentos y del contrato
del simulador.
