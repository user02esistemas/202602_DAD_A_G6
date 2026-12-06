# Especificación Maestra de Desarrollo: Sistema Distribuido "FarmaCore"

## 1. Reglas de Ejecución Autónoma (Para el Agente IA)

- **Directorio Raíz:** `H:\Proyectos\FarmaCore\`
- **Modo Autónomo:** Crea todas las carpetas, archivos de configuración, código fuente y scripts necesarios sin pedir confirmación por cada archivo.
- **Compatibilidad Multiplataforma:** Aunque se genera inicialmente en Windows (`H:\Proyectos\FarmaCore`), todo el código, scripts de `package.json`, rutas y Docker deben funcionar sin cambios en **macOS** y servidor **Ubuntu** (usar siempre rutas relativas con `/` y line endings `LF`).
- **Control de Versiones:** Crear un `.gitignore` global en la raíz y un `.gitignore` individual dentro de `farmacore-api/`, `farmacore-web/` y `farmacore-mobile/`.

## 2. Stack Tecnológico Estricto

- **Base de Datos:** SQL Server 2022 en Docker (`docker-compose.yml` en la raíz) + **Prisma ORM** (`provider = "sqlserver"`).
- **Backend (`farmacore-api`):** Node.js (v20+) + **TypeScript estricto** + Express.js + JWT + `bcrypt` + `Helmet` + `CORS` + `Zod`.
- **Frontend 1 PC/Navegador (`farmacore-web`):** **React + TypeScript** + **Bootstrap 5** (`bootstrap` + `react-bootstrap`).
- **Frontend 2 Móvil Android (`farmacore-mobile`):** **Ionic + React + TypeScript** + **Bootstrap 5** (listo para Capacitor).

## 3. Identidad Visual y Paleta de Colores (CSS / Bootstrap)

Implementar en `farmacore-web` y `farmacore-mobile` sobrescribiendo las variables de Bootstrap:

- **Verde Esmeralda (Primario / Botones / Navbar):** `#10B981` (Hover: `#059669`, Fondo suave: `#ECFDF5`).
- **Blanco Puro (Tarjetas, Tablas, Modales):** `#FFFFFF`.
- **Madera Clara (Sidebar, Bordes cálidos, Acentos secundarios):** `#D4A373` (Fondo arena/madera suave: `#F5EBE0`).
- **Texto Principal:** `#1F2937`.

## 4. Roles, Permisos y Usuarios de Prueba (Seed Obligatorio)

El sistema debe gestionar control de acceso basado en roles (RBAC) mediante middleware JWT en el backend y protección de rutas en ambos frontends:

| Rol                                 | Permisos y Módulos Habilitados                                                                                                                                   |
| :---------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`Administrador`**                 | Acceso total: Seguridad (usuarios/roles), Inventario (medicamentos/lotes/alertas), Compras (proveedores/pedidos), Ventas, Caja y Reportes.                       |
| **`Colaborador`** _(Vendedor)_      | Punto de Venta (Ventas), búsqueda de medicamentos, registro de clientes, apertura y cierre de su propia Caja. Sin acceso a configuración de usuarios ni compras. |
| **`Almacenero`** _(Opcional/Apoyo)_ | Gestión de Inventario (entradas, salidas por merma, alertas de vencimiento) y recepción de Pedidos a Proveedores.                                                |

### Datos de Prueba (`prisma/seed.ts`)

Crear un script `npm run seed` en `farmacore-api` que pueble automáticamente la base de datos con:

1. **Roles:** `Administrador`, `Colaborador`, `Almacenero`.
2. **Usuarios de prueba (todos con contraseña encriptada `123456`):**
   - Admin: `admin` (Nombre: _Segundo Cieza_, Rol: `Administrador`)
   - Colaborador 1: `vendedor1` (Nombre: _David Mendoza_, Rol: `Colaborador`)
   - Colaborador 2: `caja2` (Nombre: _Ana Torres_, Rol: `Colaborador`)
   - Almacenero: `almacen1` (Nombre: _Carlos Ruiz_, Rol: `Almacenero`)
3. **Catálogo Inicial para Pruebas de Interfaz:**
   - 2 Proveedores con RUC válido (_Distribuidora Farmacéutica del Norte SAC_, _Laboratorios Perú Farma_).
   - 8 Medicamentos variados (ej. _Paracetamol 500mg_, _Amoxicilina 500mg_, _Ibuprofeno 400mg_, _Omeprazol 20mg_, _Loratadina 10mg_, etc.).
   - Lotes asociados: incluir al menos **1 medicamento con stock bajo** (<= stock mínimo) y **1 lote próximo a vencer** (en menos de 15 días) para probar el módulo de alertas visualmente de inmediato.
   - 2 Clientes frecuentes registrados.

## 5. Modelo de Datos (`farmacore-api/prisma/schema.prisma`)

Usar `provider = "sqlserver"`. **Importante:** SQL Server en Prisma no soporta `enum` nativo; usar `String` validado con `Zod`. Evitar múltiples `onDelete: Cascade` que generen ciclos en SQL Server (usar `onDelete: NoAction` en relaciones secundarias).

- **Entidades:** `Rol`, `Usuario`, `Caja`, `Cliente`, `Venta`, `DetalleVenta`, `Comprobante`, `Proveedor`, `PedidoProveedor`, `DetallePedido`, `Medicamento`, `Lote`, `MovimientoInventario`.

## 6. Reglas Críticas de Negocio

1. **Caja:** Un usuario no puede abrir caja si ya tiene una abierta. Al cerrar caja, calcular resumen diario (unidades vendidas, ingreso bruto y ganancia real restando el `precioCompra` del lote).
2. **Ventas (Transacción Atómica):** Solo se permite vender si el usuario tiene **caja abierta**. Al confirmar venta, usar `prisma.$transaction` para: crear `Venta` y `DetalleVenta`, descontar stock de `Lote` (lógica FEFO: primero el lote que vence más pronto), registrar `MovimientoInventario` (`SALIDA`) y generar `Comprobante` interno imprimible.
3. **Compras:** Al cambiar un `PedidoProveedor` a estado `RECIBIDO`, crear automáticamente los `Lote` y registrar `MovimientoInventario` (`ENTRADA`).
4. **Interfaz de Pruebas:** En la pantalla de Login de `farmacore-web` y `farmacore-mobile`, incluir un pequeño panel colapsable o botones de **"Acceso Rápido de Prueba (Admin / Colaborador / Almacenero)"** que autocompleten las credenciales para agilizar las pruebas de usuario y la sustentación.

## 7. Estructura Exacta del Proyecto

```text
H:\Proyectos\FarmaCore\
├── .gitignore                 # Global (.DS_Store, .env, node_modules, dist, logs)
├── docker-compose.yml         # SQL Server 2022 (Puerto 1433, usuario sa, volumen persistente)
├── ARQUITECTURA_FARMACORE.md
├── farmacore-api/             # Backend Node.js + TS + Express + Prisma
│   ├── .gitignore
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── src/
│       ├── config/
│       ├── middlewares/       # authJwt, checkRole, validateZod, errorHandler
│       ├── modules/           # auth, usuarios, caja, ventas, inventario, compras, reportes
│       └── app.ts
├── farmacore-web/             # Front 1: React + TS + Bootstrap 5 (PC/Navegador)
│   ├── .gitignore
│   ├── package.json
│   └── src/
│       ├── styles/theme.css   # Paleta Verde Esmeralda + Blanco + Madera Clara
│       ├── api/
│       ├── context/
│       ├── components/
│       └── pages/
└── farmacore-mobile/          # Front 2: Ionic + React + TS + Bootstrap 5 (Android)
    ├── .gitignore
    ├── package.json
    └── src/
        ├── theme/variables.css
        ├── api/
        └── pages/
```
