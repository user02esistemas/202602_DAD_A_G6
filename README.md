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
   el directorio de datos existente. Antes de actualizar una base existente con datos,
   ejecuta `.\scripts\backup-database.ps1`. `-ApplySchema` crea/actualiza el esquema y
   carga datos demo; omítelo si no quieres aplicar cambios de base de datos.

4. Para reconstruir las tres aplicaciones:

   ```powershell
   npm run build
   ```

## Direcciones locales

- API: `http://localhost:4010/api`
- API versionada: `http://localhost:4010/api/v1`
- API local de documentos de prueba: `http://127.0.0.1:4011` (solo loopback)
- Web: `http://localhost:5183`
- Móvil en navegador: `http://localhost:5184`
- SQL Server: `localhost:1443`

Los usuarios demo (`admin`, `vendedor1`, `caja2`, `almacen1`) usan la contraseña
`123456`. Cambia o elimina estas cuentas antes de cualquier despliegue.

## Ventas y comprobantes

La pantalla **Ventas** permite agregar varios productos a una misma venta, calcula el
total y descuenta el inventario dentro de una transacción. Busca productos por nombre,
código de lote, categoría o ID; busca clientes por nombre, documento, teléfono o correo.
Genera una boleta por defecto; para seleccionar factura exige un cliente con RUC de 11
dígitos. El backend consume primero los lotes que vencen antes (FEFO), considera
vendibles los lotes que vencen durante el día actual de Lima y vuelve a comprobar el
stock al descontarlo para impedir cantidades negativas en solicitudes concurrentes.
Las ventas del cliente Web incluyen una clave de idempotencia: repetir una solicitud
tras un corte de red no crea una segunda venta.

El punto de venta incluye estas reglas de demostración, calculadas y validadas también
en el backend:

- Por compras de S/ 50 o más en productos distintos al Champú familiar 400ml, una
  unidad de ese champú tiene 50% de descuento. Se debe agregar al carrito y no se usa
  para alcanzar el mínimo.
- Un cliente registrado que tenga fecha de nacimiento y cumpla 60 años al momento de
  la compra recibe 5% de descuento sobre el subtotal después de aplicar promociones
  por producto. La fecha es opcional; sin ella no se aplica este beneficio.
- Los descuentos, subtotal bruto y total neto quedan guardados en la venta y se
  muestran en el comprobante interno.
- Puedes buscar clientes por nombre, documento, teléfono o correo; desde el cliente
  seleccionado también puedes actualizar su fecha de nacimiento para validar el
  beneficio en clientes ya registrados.

Estas reglas son promocionales de ejemplo, no un motor de campañas configurable. Antes
de usarlas comercialmente, confirma vigencia, productos excluidos, presupuesto y si las
promociones se pueden acumular. La fecha de nacimiento es un dato personal; recopílala
solo con una finalidad clara y según las obligaciones aplicables.

El documento interno se puede consultar e imprimir desde la venta o su historial. Para
simular la emisión sin SUNAT ni servicios de terceros, el backend llama a una segunda
API REST local en el puerto 4011. Esta valida los datos de prueba, devuelve un estado
`SIMULADO_ACEPTADO` y un código de verificación SHA-256; queda disponible para reintento
desde la pantalla de ventas si la API local estaba detenida. El servicio solo escucha en
loopback y se inicia con `.\scripts\start-all.ps1` o, por separado, con
`npm --prefix farmacore-api run documents-dev`.

La numeración y la impresión son internas y la API de documentos es **una simulación
académica sin validez tributaria**; no se conecta a SUNAT ni a terceros. La ruta anterior
`/api` se mantiene por compatibilidad y las aplicaciones usan `/api/v1`.

## Seguridad, API móvil y respaldos

- La API limita el tamaño de las solicitudes JSON, valida datos, registra un
  `X-Request-Id`, restringe CORS a los orígenes configurados, aplica permisos por rol y
  limita a ocho por minuto los intentos de inicio de sesión por dirección IP. Ese
  limitador es local en memoria y se reinicia al reiniciar el proceso.
- Las nuevas contraseñas de usuarios deben tener al menos 12 caracteres. Las cuentas
  demo preexistentes mantienen `123456`; cámbialas para cualquier demostración fuera
  de un equipo aislado. En producción, `JWT_SECRET` debe ser aleatorio, único y de al
  menos 32 caracteres. En desarrollo, un secreto más corto genera una advertencia.
- Por defecto, la API principal escucha solo en `127.0.0.1`. Para una prueba en la LAN,
  configura `HOST=0.0.0.0`, limita el acceso con el firewall y establece
  `VITE_API_URL` y `CORS_ORIGIN` para las direcciones de esa red. No expongas SQL
  Server ni la API de documentos a la red.
- Web e Ionic comparten el contrato REST versionado; ambos deben apuntar a la misma API,
  y ninguna aplicación cliente debe conectarse directamente a SQL Server.
- Crea una copia de seguridad antes de cambios de esquema con
  `.\scripts\backup-database.ps1`. El script usa `COPY_ONLY`, `CHECKSUM` y
  `RESTORE VERIFYONLY` y deja el archivo en el volumen local de SQL Server. No elimina
  copias antiguas. Guarda una copia adicional fuera del equipo para recuperación ante
  pérdida del disco.
- Para probar recuperación, en SQL Server Management Studio selecciona **Restore
  Database**, indica el `.bak` y usa un nombre nuevo como `FarmaCore_Restaurada`.
  Revisa la pestaña **Files** para que los archivos restaurados tengan nombres y rutas
  propios. No marques **Overwrite the existing database** para `FarmaCore`; valida la
  restauración con una conexión de prueba antes de usarla como recuperación.

Al cambiar el esquema en una base ya existente, realiza primero el respaldo y luego
ejecuta:

```powershell
npm --prefix farmacore-api run db:push
npm --prefix farmacore-api run db:generate
```

## Reportes y datos de demostración

El seed agrega medicamentos y productos de aseo personal, clientes, pedidos pendientes,
boletas marcadas con prefijo `DEMO-BOL`, ventas de los últimos 30 días y movimientos
de inventario. Es idempotente: puede volver a ejecutarse sin duplicar esas ventas ni
eliminar registros existentes. Los datos generados son únicamente de demostración y
no representan comprobantes fiscales.

En el panel web, **Reportes** permite filtrar fechas, revisar ventas y utilidad, ver
los productos más vendidos en páginas de 20, consultar lotes vencidos o próximos a
vencer, sugerencias de reposición y el Kardex por producto. El reporte acepta rangos
de hasta 366 días. La API usa `GET /api/v1/reportes?desde=AAAA-MM-DD&hasta=AAAA-MM-DD&pagina=1`
y `GET /api/v1/reportes/kardex?medicamentoId=1&desde=AAAA-MM-DD&hasta=AAAA-MM-DD`.

## APK Android por Wi-Fi local

El proyecto Android actual se genera desde `farmacore-web` (donde está la carpeta
`android/`). La URL del APK está en `farmacore-web/.env.production`; ahora apunta a
`http://192.168.18.23:4010/api/v1`. Si cambia la IP que muestra `ipconfig getifaddr en0`,
actualiza ese archivo y vuelve a generar la APK.

La API debe estar en ejecución y escuchar en la red local. En `farmacore-api/.env`,
configura `HOST=0.0.0.0` y agrega `http://localhost,https://localhost` a `CORS_ORIGIN`
(la configuración local de este equipo ya quedó preparada). Reinicia la API después
de cambiar el archivo. El teléfono y el Mac deben estar conectados a la misma Wi-Fi;
permite el puerto `4010` en el firewall de macOS si se solicita. No expongas SQL Server
ni la API de documentos a la red.

Para generar la APK se requiere Node.js 24 o superior (Capacitor CLI 9.2.0) y Android
SDK Platform 36 instalado desde Android Studio > SDK Manager. En este equipo Java 21
está disponible, pero todavía no se encontró el Android SDK; Gradle no puede terminar
la compilación hasta instalarlo.

Para compilar e instalar una APK de depuración:

```sh
npm --prefix farmacore-web run android:apk
```

El archivo resultante estará en
`farmacore-web/android/app/build/outputs/apk/debug/app-debug.apk`. Puedes copiarlo al
teléfono e instalarlo; Android podría pedir permiso para instalar aplicaciones desde
esa fuente. Es una APK de depuración para pruebas. Para distribuirla, configura una
firma de release y sirve la API mediante HTTPS; `cleartext: true` solo es apropiado
para una prueba en una red local confiable.

`farmacore-mobile` sigue siendo el cliente Ionic independiente; su Android nativo se
prepara desde esa carpeta con `npm run cap:add:android` una vez y luego `npm run cap:sync`.

Las pruebas unitarias focalizadas de FEFO, disponibilidad de lotes, cantidades
duplicadas, redondeo de descuentos y edad se ejecutan con
`npm --prefix farmacore-api test`.
