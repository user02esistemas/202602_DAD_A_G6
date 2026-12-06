# Especificación Maestra de Desarrollo: Sistema Distribuido "FarmaCore"

## Arquitectura General

El proyecto está estructurado en tres capas separadas:

- **Backend** (`farmacore-api`): API REST con Express, TypeScript y Prisma (SQL Server). Expose endpoints bajo `/api`.
- **Web (PC/Browser)** (`farmacore-web`): SPA React + TypeScript. Consume la API del backend en `http://localhost:4010/api`. Incluye autenticación JWT, RBAC y panel de acceso rápido para pruebas.
- **Móvil (Android)** (`farmacore-mobile`): Ionic+React con la misma capa web como base.

## Detalles de `farmacore-web`

- **Enrutamiento**: React Router v6.
- **Gestión de estado**: Context API para autenticación y datos compartidos.
- **Estilos**: Bootstrap 5 sobrescrito con variables CSS que implementan la paleta verde esmeralda (#10B981), blanco puro, madera clara (#D4A373) y texto principal (#1F2937).
- **Interfaz**:
  - `Login`: Formulario de autenticación + panel colapsable de acceso rápido para usuarios de prueba (admin / vendedor1 / almacen1).
  - `Dashboard` y módulos (`Usuarios`, `Caja`, `Ventas`, `Inventario`, `Compras`, `Reportes`). Cada módulo hace peticiones a su respectivo endpoint REST.
- **Persistencia**: Token JWT guardado en `localStorage`. Redirección a `/login` si falta el token.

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
