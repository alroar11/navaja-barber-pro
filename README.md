# Navaja & Co. — v2.0

Sistema de gestión operativa, CRM, portal de clientes, administración dinámica y cierre de caja diario para barbería, construido con Next.js (App Router), TypeScript, Tailwind CSS y Prisma + SQLite.

## Novedades de la v2.0 (Fase 5)
- **Esquema ampliado (9 tablas en SQLite):** `User`, `Client`, `Chair`, `Appointment`, `Payment`, `Commission`, `ShopSettings`, `Service` y `CashClosing`.
- **Administración dinámica (`ADMIN`):** identidad de marca con logo en Data URL validado, catálogo editable de servicios (con *snapshot* histórico en citas) y gestión de personal con tasas de comisión individuales.
- **Login interactivo:** diseño simétrico con barber pole de giro lento y símbolos de barbería.
- **Cierre de caja diario (`ADMIN` y `RECEPCION`):** arqueo en tiempo real, desglose por método de pago, liquidación de comisiones por barbero (`LIBERADA` → `PAGADA` en `ADMIN`), acta oficial, impresión y auditoría de cierres.

## Stack y verificación
- **Base de datos:** `npx prisma db push` y `npx prisma generate`
- **Tipos:** `npx tsc --noEmit`
- **Lint:** `npm run lint`
- **Pruebas QA:** `npx vitest run`
- **Build:** `npm run build`

## Puesta en marcha local
1. Instala dependencias: `npm install`
2. Configura `.env` con `DATABASE_URL="file:./dev.db"` (no se versiona).
3. Sincroniza el esquema y siembra datos base:
   ```bash
   npx prisma db push
   npx prisma generate
   npx tsx prisma/seed.ts