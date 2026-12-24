# QA Checklist — Navaja & Co. (`navaja-barber-pro`)

## 1. Seguridad, Sesiones y RBAC (4 Roles)
- [ ] Login valida contraseñas hasheadas con `bcryptjs` y emite JWT en cookie `httpOnly` (`jose`).
- [ ] Solicitudes sin sesión a rutas protegidas devuelven `401 Unauthorized`.
- [ ] `assertRole` rechaza con `403 Forbidden` cualquier rol no autorizado.
- [ ] Aislamiento `CLIENTE`: solo puede consultar y crear reservas asociadas a su propio perfil.
- [ ] Aislamiento `BARBERO`: solo puede completar citas donde `appointment.barberId === session.userId` y nunca puede aprobar pagos (`403`).

## 2. Concurrencia y Transacciones Atómicas
- [ ] Dos reservas simultáneas para el mismo `barberId + date + startTime` ejecutan bajo `$transaction`.
- [ ] Resultado obligatorio: una solicitud responde `201 Created` y la competidora `409 Conflict` (capturando `P2002`).

## 3. Pagos, Vouchers y Candado Financiero de Comisiones
- [ ] Código de voucher es único (`voucherCode @unique`); un voucher repetido devuelve `409 Conflict`.
- [ ] Flujo separado: `REGISTRADO` (cliente o recepción) vs. `APROBADO` (únicamente `ADMIN` o `RECEPCION`).
- [ ] Toda comisión equivale al 40% del `netPrice` y nace en estado `BLOQUEADA`.
- [ ] Completar la cita sin pago aprobado mantiene la comisión en `BLOQUEADA`.
- [ ] Aprobar el pago sin cita completada mantiene la comisión en `BLOQUEADA`.
- [ ] La comisión pasa a `LIBERADA` únicamente cuando coinciden: `appointment.status === "COMPLETADA"` **Y** `payment.status === "APROBADO"`.

## 4. Reglas Comerciales y CRM
- [ ] Si `discountPercent > 15` y el creador no es `ADMIN`, la cita se guarda con `approvalRequired = true`.
- [ ] Si `discountPercent > 15` y el creador es `ADMIN`, `approvalRequired = false`.
- [ ] Alta de cliente CRM con teléfono o correo existente devuelve `409 Conflict`.

## 5. Rendimiento y Calidad Técnica
- [ ] Consulta del tablero diario (`Promise.all`) responde en `< 100 ms`.
- [ ] `npx tsc --noEmit` devuelve `0` errores bajo `strict: true` (sin `any`).
- [ ] `npx vitest run` pasa `5/5` pruebas automatizadas en verde.
- [ ] `npm run build` compila sin errores para producción.