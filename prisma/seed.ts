import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function main(): Promise<void> {
  const defaultPasswordHash = await bcrypt.hash("Navaja2026!", 10);

  // 0. Configuración inicial de la barbería (singleton "default")
  await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      shopName: "Navaja & Co.",
      tagline: "Atelier de Barbería Contemporánea",
      logoDataUrl: null,
      address: "Av. Larco 450, Miraflores",
      phone: "+51 987 654 321",
      openHour: "09:00",
      closeHour: "20:00",
      defaultCommissionRate: 0.4,
    },
  });

  // 0.1 Catálogo inicial de servicios en base de datos
  const initialServices = [
    {
      code: "CORTE_CLASICO",
      name: "Corte Clásico Editorial",
      description: "Tijera, máquina de precisión, lavado tibio y peinado artesanal.",
      durationMin: 45,
      basePrice: 50,
      category: "CORTE",
      sortOrder: 1,
    },
    {
      code: "BARBA_RITUAL",
      name: "Ritual de Barba & Toalla Caliente",
      description: "Perfilado a navaja libre, vapor aromático y aceite de cedro.",
      durationMin: 30,
      basePrice: 40,
      category: "BARBA",
      sortOrder: 2,
    },
    {
      code: "COMBO_NAVAJA",
      name: "Combo Navaja & Co. (Corte + Barba)",
      description: "Experiencia completa de corte editorial más ritual de barba.",
      durationMin: 45,
      basePrice: 80,
      category: "COMBO",
      sortOrder: 3,
    },
    {
      code: "AFEITADO_TRADICIONAL",
      name: "Afeitado Tradicional de Maestro",
      description: "Espuma batida en brocha de tejón, doble pasada y bálsamo frío.",
      durationMin: 30,
      basePrice: 45,
      category: "RITUAL",
      sortOrder: 4,
    },
  ];

  for (const svc of initialServices) {
    await prisma.service.upsert({
      where: { code: svc.code },
      update: {},
      create: {
        ...svc,
        active: true,
      },
    });
  }

  // 1. Usuarios base (4 roles reales + especialidades de barberos)
  const admin = await prisma.user.upsert({
    where: { email: "admin@navajaco.pe" },
    update: { name: "Giancarlo Robles", role: "ADMIN", active: true },
    create: {
      name: "Giancarlo Robles",
      email: "admin@navajaco.pe",
      passwordHash: defaultPasswordHash,
      role: "ADMIN",
      specialty: "Dirección & Estrategia",
      commissionRate: 0.4,
    },
  });

  const recepcion = await prisma.user.upsert({
    where: { email: "recepcion@navajaco.pe" },
    update: { name: "Valeria Mendoza", role: "RECEPCION", active: true },
    create: {
      name: "Valeria Mendoza",
      email: "recepcion@navajaco.pe",
      passwordHash: defaultPasswordHash,
      role: "RECEPCION",
      specialty: "Recepción & Experiencia",
      commissionRate: 0.4,
    },
  });

  const barbero1 = await prisma.user.upsert({
    where: { email: "barbero1@navajaco.pe" },
    update: {
      name: "Mateo Vargas",
      role: "BARBERO",
      active: true,
      specialty: "Fade Editorial & Tijera Clásica",
    },
    create: {
      name: "Mateo Vargas",
      email: "barbero1@navajaco.pe",
      passwordHash: defaultPasswordHash,
      role: "BARBERO",
      specialty: "Fade Editorial & Tijera Clásica",
      commissionRate: 0.4,
    },
  });

  const barbero2 = await prisma.user.upsert({
    where: { email: "barbero2@navajaco.pe" },
    update: {
      name: "Diego Salvatierra",
      role: "BARBERO",
      active: true,
      specialty: "Navaja Libre & Ritual de Barba",
    },
    create: {
      name: "Diego Salvatierra",
      email: "barbero2@navajaco.pe",
      passwordHash: defaultPasswordHash,
      role: "BARBERO",
      specialty: "Navaja Libre & Ritual de Barba",
      commissionRate: 0.4,
    },
  });

  const clienteUser = await prisma.user.upsert({
    where: { email: "cliente@navajaco.pe" },
    update: { name: "Carlos Paredes", role: "CLIENTE", active: true },
    create: {
      name: "Carlos Paredes",
      email: "cliente@navajaco.pe",
      passwordHash: defaultPasswordHash,
      role: "CLIENTE",
    },
  });

  // 2. Cuatro sillones físicos (SILLON-01 a SILLON-04)
  const chair1 = await prisma.chair.upsert({
    where: { code: "SILLON-01" },
    update: { name: "Sillón 01 · Clásico", zone: "VENTANAL", barberId: barbero1.id },
    create: {
      code: "SILLON-01",
      name: "Sillón 01 · Clásico",
      zone: "VENTANAL",
      status: "DISPONIBLE",
      barberId: barbero1.id,
    },
  });

  const chair2 = await prisma.chair.upsert({
    where: { code: "SILLON-02" },
    update: { name: "Sillón 02 · Navaja", zone: "VENTANAL", barberId: barbero2.id },
    create: {
      code: "SILLON-02",
      name: "Sillón 02 · Navaja",
      zone: "VENTANAL",
      status: "DISPONIBLE",
      barberId: barbero2.id,
    },
  });

  await prisma.chair.upsert({
    where: { code: "SILLON-03" },
    update: { name: "Sillón 03 · Maestro", zone: "SALON_CENTRAL", barberId: barbero1.id },
    create: {
      code: "SILLON-03",
      name: "Sillón 03 · Maestro",
      zone: "SALON_CENTRAL",
      status: "DISPONIBLE",
      barberId: barbero1.id,
    },
  });

  await prisma.chair.upsert({
    where: { code: "SILLON-04" },
    update: { name: "Sillón 04 · Ritual VIP", zone: "PRIVADO", barberId: barbero2.id },
    create: {
      code: "SILLON-04",
      name: "Sillón 04 · Ritual VIP",
      zone: "PRIVADO",
      status: "DISPONIBLE",
      barberId: barbero2.id,
    },
  });

  // 3. Clientes CRM (uno enlazado al Portal Cliente + dos de cartera)
  const client1 = await prisma.client.upsert({
    where: { email: "cliente@navajaco.pe" },
    update: { fullName: "Carlos Paredes", phone: "+51987654321", stage: "ACTIVO", userId: clienteUser.id },
    create: {
      fullName: "Carlos Paredes",
      phone: "+51987654321",
      email: "cliente@navajaco.pe",
      stage: "ACTIVO",
      notes: "Prefiere degradado medio y toalla caliente.",
      userId: clienteUser.id,
    },
  });

  const client2 = await prisma.client.upsert({
    where: { email: "rodrigo.alarcon@correo.pe" },
    update: { fullName: "Rodrigo Alarcón", phone: "+51912345678", stage: "VIP" },
    create: {
      fullName: "Rodrigo Alarcón",
      phone: "+51912345678",
      email: "rodrigo.alarcon@correo.pe",
      stage: "VIP",
      notes: "Cliente frecuente los viernes por la tarde.",
    },
  });

  await prisma.client.upsert({
    where: { email: "sebastian.flores@correo.pe" },
    update: { fullName: "Sebastián Flores", phone: "+51945612378", stage: "LEAD" },
    create: {
      fullName: "Sebastián Flores",
      phone: "+51945612378",
      email: "sebastian.flores@correo.pe",
      stage: "LEAD",
      notes: "Consultó por el combo corte + perfilado de barba.",
    },
  });

  // 4. Dos citas iniciales para el tablero de hoy
  const today = getTodayISO();

  const appt1 = await prisma.appointment.upsert({
    where: {
      barberId_date_startTime: {
        barberId: barbero1.id,
        date: today,
        startTime: "10:00",
      },
    },
    update: {},
    create: {
      date: today,
      startTime: "10:00",
      endTime: "10:45",
      serviceCode: "COMBO_NAVAJA",
      serviceName: "Combo Navaja & Co. (Corte + Barba)",
      durationMin: 45,
      basePrice: 80,
      discountPercent: 0,
      netPrice: 80,
      approvalRequired: false,
      status: "CONFIRMADA",
      clientId: client1.id,
      barberId: barbero1.id,
      chairId: chair1.id,
      createdById: recepcion.id,
    },
  });

  await prisma.commission.upsert({
    where: { appointmentId: appt1.id },
    update: {},
    create: {
      appointmentId: appt1.id,
      barberId: barbero1.id,
      rate: 0.4,
      amount: 32,
      status: "BLOQUEADA",
    },
  });

  await prisma.payment.upsert({
    where: { appointmentId: appt1.id },
    update: {},
    create: {
      appointmentId: appt1.id,
      amount: 80,
      method: "YAPE",
      voucherCode: "YAPE-SEED-0001",
      status: "REGISTRADO",
      registeredById: clienteUser.id,
    },
  });

  const appt2 = await prisma.appointment.upsert({
    where: {
      barberId_date_startTime: {
        barberId: barbero2.id,
        date: today,
        startTime: "11:00",
      },
    },
    update: {},
    create: {
      date: today,
      startTime: "11:00",
      endTime: "11:45",
      serviceCode: "CORTE_CLASICO",
      serviceName: "Corte Clásico Editorial",
      durationMin: 45,
      basePrice: 50,
      discountPercent: 10,
      netPrice: 45,
      approvalRequired: false,
      status: "EN_ATENCION",
      clientId: client2.id,
      barberId: barbero2.id,
      chairId: chair2.id,
      createdById: admin.id,
    },
  });

  await prisma.commission.upsert({
    where: { appointmentId: appt2.id },
    update: {},
    create: {
      appointmentId: appt2.id,
      barberId: barbero2.id,
      rate: 0.4,
      amount: 18,
      status: "BLOQUEADA",
    },
  });

  console.log("Seed v2.0 completado correctamente para Navaja & Co.");
  console.log(`Fecha operativa cargada: ${today}`);
  console.log("Configuración de marca y 4 servicios iniciales sincronizados.");
}

main()
  .catch((error: unknown) => {
    console.error("Error ejecutando el seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });