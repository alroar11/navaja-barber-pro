# Navaja & Co.

Sistema modular de gestión operativa, CRM, control de caja/comisiones y portal de clientes para barbería, construido con **Next.js (App Router + Turbopack + Cache Components)**, **Prisma 6**, **SQLite**, **Tailwind CSS v4**, **jose** y **Vitest**.

## Arquitectura y estética
- **Módulos por dominio (`src/modules/`):** `auth`, `crm`, `operations`, `portal`, más utilidades en `src/lib/` (`prisma.ts`, `errors.ts`).
- **Rutas API (`src/app/api/`):** autenticación (`/api/auth/*`), tablero diario (`/api/board`), sillones (`/api/chairs/[id]`), citas (`/api/appointments`, `/api/appointments/[id]/status`), pagos/vouchers (`/api/payments`, `/api/payments/[id]/approve`), CRM (`/api/clients`, `/api/clients/[id]`) y autoservicio (`/api/portal`).
- **Frontend (`src/components/`):** estética *Editorial Warm Craft*, `LoginView`, mapa interactivo en SVG nativo de 4 sillones (`ChairFloorMap`), `OperationsWorkspace` y `ClientPortalView`.

## Reglas de negocio y seguridad
- **RBAC:** `ADMIN`, `RECEPCION`, `BARBERO` y `CLIENTE` con JWT en cookie `httpOnly` (`jose`).
- **Concurrencia atómica:** reservas en `$transaction` con restricción única `(chairId, date, startTime)` -> `409 Conflict` ante colisiones.
- **Descuentos:** `> 15%` marca `approvalRequired` si quien agenda no es `ADMIN`.
- **Candado financiero (40%):** comisiones liberadas solo si la cita está `COMPLETADA` y el pago `APROBADO`; vouchers únicos (`409` en duplicados).
- **CRM anti-duplicados:** bloqueo `409` ante teléfono o correo repetidos.

## Arranque rápido
```bash
npx prisma db push
npx prisma db seed
npm run dev