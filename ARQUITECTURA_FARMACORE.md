# Especificación Maestra de Desarrollo: Sistema Distribuido "FarmaCore"

## Arquitectura General

El proyecto está estructurado en tres capas separadas:

- **Backend** (`farmacore-api`): API REST versionada (`/api/v1`) con Express, TypeScript y Prisma (SQL Server). Conserva `/api` como alias compatible.
- **Servicio local de documentos** (`farmacore-api/src/services/documentosApi.ts`): proceso REST separado en `127.0.0.1:4011` que simula la validación/emisión de boletas y facturas sin conexión a SUNAT ni proveedores.
- **Web (PC/Browser)** (`farmacore-web`): SPA React + TypeScript. Consume la API en `http://localhost:4010/api/v1`. Incluye autenticación JWT y RBAC.
- **Móvil (Android)** (`farmacore-mobile`): Ionic+React con la misma capa web como base.

## Detalles de `farmacore-web`

- **Enrutamiento**: React Router v6.
- **Gestión de estado**: Context API para autenticación y datos compartidos.
- **Estilos**: Bootstrap 5 sobrescrito con variables CSS que implementan la paleta verde esmeralda (#10B981), blanco puro, madera clara (#D4A373) y texto principal (#1F2937).
- **Interfaz**:
  - `Login`: Formulario de autenticación + panel colapsable de acceso rápido para usuarios de prueba (admin / vendedor1 / almacen1).
  - `Dashboard` y módulos (`Usuarios`, `Caja`, `Ventas`, `Inventario`, `Compras`, `Reportes`). Cada módulo hace peticiones a su respectivo endpoint REST.
- **Persistencia**: Token JWT guardado en `localStorage`. Redirección a `/login` si falta el token.

## Ventas y comprobantes

- Una venta contiene uno o varios productos; la API valida existencias, descuenta lotes
  con FEFO y registra detalles, movimientos y comprobante en una transacción. El
  descuento de stock es condicional y atómico; si otra solicitud agota las existencias,
  la venta se revierte sin permitir stock negativo. Las fechas se evalúan por día
  calendario de Lima, incluido el día de vencimiento.
- La búsqueda de productos incluye nombre, categoría, lote e ID; la búsqueda de clientes
  es remota y consulta nombre, documento, teléfono y correo para limitar los resultados.
- El tipo predeterminado es `BOLETA`. `FACTURA` requiere un cliente asociado con RUC de
  11 dígitos. Los comprobantes internos usan series `B001`/`F001` y pueden imprimirse
  desde el navegador.
- Promociones de demostración: una unidad de Champú familiar 400ml al 50% si el subtotal
  de otros productos llega a S/ 50; 5% adicional para clientes de 60 años o más con fecha
  de nacimiento registrada. El backend calcula descuentos en céntimos, los distribuye
  entre detalles de venta y conserva subtotal bruto, descuento y total neto.
- La fecha de nacimiento es opcional y solo se usa para comprobar la elegibilidad del
  descuento por edad. Debe tratarse como dato personal y protegerse según la política de
  privacidad de la farmacia.
- Estos documentos son internos y no tienen validez tributaria ni se envían a SUNAT.
- Tras confirmar la venta, el backend llama al servicio local del puerto 4011. Este
  devuelve `SIMULADO_ACEPTADO`, un SHA-256 reproducible y un aviso de que el documento
  no tiene validez tributaria. Si no está disponible, se conserva como `PENDIENTE` y se
  puede reintentar desde web; el simulador solo escucha en loopback.
- Las solicitudes de venta de web usan claves de idempotencia y una huella del payload:
  reintentar la misma solicitud devuelve la venta existente; reutilizar la clave con
  contenido distinto se rechaza.
- Pruebas unitarias cubren FEFO, vencimiento en Lima, stock insuficiente, cantidades
  repetidas, reparto exacto de descuentos y elegibilidad por edad.

## Arquitectura distribuida: recomendaciones

- **Clientes desacoplados**: la web React y la futura app Ionic deben consumir la misma
  API REST/JSON. Ningún frontend debe conectarse directamente a SQL Server ni duplicar
  reglas como control de stock, caja o permisos.
- **Contrato de servicios**: web y móvil usan `/api/v1`; `/api` permanece como alias
  compatible. Todo cambio incompatible futuro debe publicarse en otra versión.
- **Configuración por entorno**: apuntar clientes a la API con `VITE_API_URL` y
  configurar CORS por origen. La API escucha en loopback por defecto; para una prueba
  móvil en LAN se debe definir `HOST`, firewall y URL accesible de la máquina. SQL
  Server y el simulador no se exponen a la red.
- **Seguridad de API**: autenticación JWT, roles, límites de entrada, rate limit local
  del login y un identificador de solicitud en cada respuesta. El rate limit en
  memoria es educativo; un despliegue distribuido requiere un limitador compartido y
  HTTPS.
- **Despliegue y recuperación**: crear copias SQL Server con
  `scripts/backup-database.ps1` y `RESTORE VERIFYONLY`. No se purgan copias
  automáticamente; guardar copias fuera del equipo y probar restauraciones manuales
  en una base aislada.
- **Simulación del curso**: el servicio local de documentos reemplaza toda integración
  fiscal externa; las respuestas y series son ficticias y nunca deben interpretarse
  como emisión válida.

## Estructura de Archivos

```
H:\Proyectos\FarmaCore\farmacore-web/
├── package.json
├── .gitignore
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── styles/
    │   └── theme.css
    ├── api/
    │   └── index.ts
    ├── context/
    │   └── AuthContext.tsx
    ├── components/
    │   └── Navbar.tsx
    ├── pages/
    │   ├── Login.tsx
    │   ├── Dashboard.tsx
    │   ├── Usuarios.tsx
    │   ├── Caja.tsx
    │   ├── Ventas.tsx
    │   ├── Inventario.tsx
    │   ├── Compras.tsx
    │   └── Reportes.tsx
    ├── App.tsx
    └── main.tsx
```
