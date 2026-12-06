# FarmaCore

Sistema local de farmacia con API Express/Prisma, panel web y aplicación Ionic para móvil.

## Preparar el entorno

Se requiere Node.js 20 o superior y Docker Desktop con SQL Server disponible.

1. Instala las dependencias de cada aplicación:

   ```powershell
   npm --prefix farmacore-api install
   npm --prefix farmacore-web install
   npm --prefix farmacore-mobile install
   ```

2. Copia `farmacore-api/.env.example` a `farmacore-api/.env`. Mantén en `DATABASE_URL` el
   mismo usuario/contraseña que usa SQL Server en `docker-compose.yml`. El password
   predeterminado es solo para desarrollo local.
3. Desde la raíz inicializa el contenedor, el esquema y los datos de prueba:

   ```powershell
   .\scripts\start-all.ps1 -ApplySchema
   ```

   El script no recrea un contenedor SQL Server que ya está ejecutándose y conserva
   el directorio de datos existente. `-ApplySchema` crea/actualiza el esquema y carga
   datos demo; omítelo si no quieres aplicar cambios de base de datos.

4. Para reconstruir las tres aplicaciones:

   ```powershell
   npm run build
   ```

## Direcciones locales

- API: `http://localhost:4010/api`
- Web: `http://localhost:5183`
- Móvil en navegador: `http://localhost:5184`
- SQL Server: `localhost:1443`

Los usuarios demo (`admin`, `vendedor1`, `caja2`, `almacen1`) usan la contraseña
`123456`. Cambia o elimina estas cuentas antes de cualquier despliegue.

## Reportes y datos de demostración

El seed agrega medicamentos y productos de aseo personal, clientes, pedidos pendientes,
boletas marcadas con prefijo `DEMO-BOL`, ventas de los últimos 30 días y movimientos
de inventario. Es idempotente: puede volver a ejecutarse sin duplicar esas ventas ni
eliminar registros existentes. Los datos generados son únicamente de demostración y
no representan comprobantes fiscales.

En el panel web, **Reportes** permite filtrar fechas, revisar ventas y utilidad, ver
los productos más vendidos en páginas de 20, consultar lotes vencidos o próximos a
vencer, sugerencias de reposición y el Kardex por producto. El reporte acepta rangos
de hasta 366 días. La API usa `GET /api/reportes?desde=AAAA-MM-DD&hasta=AAAA-MM-DD&pagina=1`
y `GET /api/reportes/kardex?medicamentoId=1&desde=AAAA-MM-DD&hasta=AAAA-MM-DD`.

Para preparar la plataforma Android, desde `farmacore-mobile` ejecuta
`npm run cap:add:android` una vez y luego `npm run cap:sync`.
