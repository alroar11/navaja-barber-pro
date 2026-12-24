import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/modules/auth/types";
import { createClient } from "@/modules/crm/crm.service";
import {
  approvePayment,
  createAppointment,
  getDailyBoard,
  registerPayment,
  updateAppointmentStatus,
} from "@/modules/operations/operations.service";

const TEST_DATE = "2030-06-15";
const QA_EMAIL_1 = "qa.duplicado1@navajaco.pe";
const QA_EMAIL_2 = "qa.duplicado2@navajaco.pe";

let adminSession: SessionUser;
let recepcionSession: SessionUser;
let barbero1Session: SessionUser;
let barbero2Session: SessionUser;
let clienteSession: SessionUser;

let client1Id: string;
let client2Id: string;
let chair1Id: string;
let chair2Id: string;

async function expectAppError(
  action: Promise<unknown>,
  expectedStatus: number,
  expectedCode?: string,
): Promise<void> {
  let caught: unknown = null;
  try {
    await action;
  } catch (error: unknown) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(AppError);
  if (caught instanceof AppError) {
    expect(caught.statusCode).toBe(expectedStatus);
    if (expectedCode) {
      expect(caught.code).toBe(expectedCode);
    }
  }
}

async function cleanupTestData(): Promise<void> {
  await prisma.appointment.deleteMany({
    where: { date: TEST_DATE },
  });

  await prisma.client.deleteMany({
    where: {
      email: { in: [QA_EMAIL_1, QA_EMAIL_2] },
    },
  });
}

beforeAll(async () => {
  await cleanupTestData();

  const [admin, recepcion, barbero1, barbero2, clienteUser, clients, chairs] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "admin@navajaco.pe" } }),
      prisma.user.findUniqueOrThrow({
        where: { email: "recepcion@navajaco.pe" },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: "barbero1@navajaco.pe" },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: "barbero2@navajaco.pe" },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: "cliente@navajaco.pe" },
        include: { clientProfile: { select: { id: true } } },
      }),
      prisma.client.findMany({ orderBy: { createdAt: "asc" }, take: 2 }),
      prisma.chair.findMany({ orderBy: { code: "asc" }, take: 2 }),
    ]);

  client1Id = clienteUser.clientProfile?.id ?? clients[0].id;
  client2Id = clients.find((c) => c.id !== client1Id)?.id ?? clients[1].id;
  chair1Id = chairs[0].id;
  chair2Id = chairs[1].id;

  adminSession = {
    userId: admin.id,
    name: admin.name,
    email: admin.email,
    role: "ADMIN",
    clientId: null,
  };

  recepcionSession = {
    userId: recepcion.id,
    name: recepcion.name,
    email: recepcion.email,
    role: "RECEPCION",
    clientId: null,
  };

  barbero1Session = {
    userId: barbero1.id,
    name: barbero1.name,
    email: barbero1.email,
    role: "BARBERO",
    clientId: null,
  };

  barbero2Session = {
    userId: barbero2.id,
    name: barbero2.name,
    email: barbero2.email,
    role: "BARBERO",
    clientId: null,
  };

  clienteSession = {
    userId: clienteUser.id,
    name: clienteUser.name,
    email: clienteUser.email,
    role: "CLIENTE",
    clientId: client1Id,
  };
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.$disconnect();
});

describe("QA Automatizado — Navaja & Co. (Operaciones, Seguridad y Rendimiento)", () => {
  it("1. Concurrencia atómica: dos reservas simultáneas en el mismo horario devuelven 1 éxito y 1 conflicto 409", async () => {
    const payload = {
      date: TEST_DATE,
      startTime: "09:00",
      serviceCode: "CORTE_CLASICO",
      clientId: client1Id,
      barberId: barbero1Session.userId,
      chairId: chair1Id,
    };

    const results = await Promise.allSettled([
      createAppointment(recepcionSession, payload),
      createAppointment(adminSession, { ...payload, clientId: client2Id }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const failure = rejected[0];
    expect(failure.reason).toBeInstanceOf(AppError);
    if (failure.reason instanceof AppError) {
      expect(failure.reason.statusCode).toBe(409);
      expect(failure.reason.code).toBe("SLOT_CONFLICT");
    }
  });

  it("2. Candado financiero de comisiones (40%) y unicidad de voucher: libera solo con cita COMPLETADA y pago APROBADO", async () => {
    // Escenario A: primero se completa la cita, luego se aprueba el pago
    const apptA = await createAppointment(recepcionSession, {
      date: TEST_DATE,
      startTime: "10:00",
      serviceCode: "COMBO_NAVAJA", // S/ 80 -> comisión 40% = S/ 32
      clientId: client1Id,
      barberId: barbero1Session.userId,
      chairId: chair1Id,
    });

    expect(apptA.netPrice).toBe(80);
    expect(apptA.commission?.amount).toBe(32);
    expect(apptA.commission?.status).toBe("BLOQUEADA");

    const paymentA = await registerPayment(clienteSession, {
      appointmentId: apptA.id,
      method: "YAPE",
      voucherCode: "QA-VOUCHER-2030-A",
    });
    expect(paymentA.status).toBe("REGISTRADO");

    // Completar cita SIN pago aprobado -> comisión debe seguir BLOQUEADA
    const completedWithoutApproval = await updateAppointmentStatus(
      barbero1Session,
      apptA.id,
      "COMPLETADA",
    );
    expect(completedWithoutApproval.status).toBe("COMPLETADA");
    expect(completedWithoutApproval.commission?.status).toBe("BLOQUEADA");

    // Aprobar pago con cita ya COMPLETADA -> comisión pasa a LIBERADA
    const approvedA = await approvePayment(recepcionSession, paymentA.id);
    expect(approvedA.status).toBe("APROBADO");
    expect(approvedA.appointment.commission?.status).toBe("LIBERADA");
    expect(approvedA.appointment.commission?.releasedAt).not.toBeNull();

    // Escenario B: orden inverso (primero pago APROBADO, luego cita COMPLETADA) + voucher duplicado 409
    const apptB = await createAppointment(recepcionSession, {
      date: TEST_DATE,
      startTime: "11:00",
      serviceCode: "CORTE_CLASICO", // S/ 50 -> comisión 40% = S/ 20
      clientId: client2Id,
      barberId: barbero2Session.userId,
      chairId: chair2Id,
    });

    await expectAppError(
      registerPayment(recepcionSession, {
        appointmentId: apptB.id,
        method: "YAPE",
        voucherCode: "QA-VOUCHER-2030-A",
      }),
      409,
      "DUPLICATE_VOUCHER",
    );

    const paymentB = await registerPayment(recepcionSession, {
      appointmentId: apptB.id,
      method: "PLIN",
      voucherCode: "QA-VOUCHER-2030-B",
    });

    const approvedBeforeComplete = await approvePayment(
      adminSession,
      paymentB.id,
    );
    expect(approvedBeforeComplete.appointment.commission?.status).toBe(
      "BLOQUEADA",
    );

    const completedAfterApproval = await updateAppointmentStatus(
      barbero2Session,
      apptB.id,
      "COMPLETADA",
    );
    expect(completedAfterApproval.commission?.status).toBe("LIBERADA");
    expect(completedAfterApproval.commission?.amount).toBe(20);
  });

  it("3. Seguridad RBAC y aislamiento por rol: bloquea con 403 acciones fuera de rol o sobre registros ajenos", async () => {
    const appt = await createAppointment(recepcionSession, {
      date: TEST_DATE,
      startTime: "12:00",
      serviceCode: "BARBA_RITUAL",
      clientId: client1Id,
      barberId: barbero1Session.userId,
      chairId: chair1Id,
    });

    const payment = await registerPayment(recepcionSession, {
      appointmentId: appt.id,
      method: "TRANSFERENCIA",
      voucherCode: "QA-VOUCHER-2030-RBAC",
    });

    // Barbero 2 intenta completar cita asignada a Barbero 1 -> 403
    await expectAppError(
      updateAppointmentStatus(barbero2Session, appt.id, "COMPLETADA"),
      403,
      "BARBER_ISOLATION_VIOLATION",
    );

    // Barbero 1 intenta aprobar un pago -> 403
    await expectAppError(approvePayment(barbero1Session, payment.id), 403);

    // Cliente intenta reservar a nombre de otro cliente -> 403
    await expectAppError(
      createAppointment(clienteSession, {
        date: TEST_DATE,
        startTime: "13:00",
        serviceCode: "CORTE_CLASICO",
        clientId: client2Id,
        barberId: barbero1Session.userId,
        chairId: chair1Id,
      }),
      403,
    );

    // Cliente intenta leer el tablero operativo interno -> 403
    await expectAppError(getDailyBoard(clienteSession, TEST_DATE), 403);
  });

  it("4. Descuentos especiales (>15%) y CRM anti-duplicados: exige aprobación si no es ADMIN y bloquea duplicados con 409", async () => {
    const discountedByReception = await createAppointment(recepcionSession, {
      date: TEST_DATE,
      startTime: "14:00",
      serviceCode: "CORTE_CLASICO", // S/ 50 con 20% desc -> S/ 40 neto -> comisión S/ 16
      clientId: client1Id,
      barberId: barbero1Session.userId,
      chairId: chair1Id,
      discountPercent: 20,
    });

    expect(discountedByReception.approvalRequired).toBe(true);
    expect(discountedByReception.netPrice).toBe(40);
    expect(discountedByReception.commission?.amount).toBe(16);

    const discountedByAdmin = await createAppointment(adminSession, {
      date: TEST_DATE,
      startTime: "15:00",
      serviceCode: "CORTE_CLASICO",
      clientId: client2Id,
      barberId: barbero2Session.userId,
      chairId: chair2Id,
      discountPercent: 20,
    });

    expect(discountedByAdmin.approvalRequired).toBe(false);

    const createdClient = await createClient(recepcionSession, {
      fullName: "Lucas QA Herrera",
      phone: "+51999000111",
      email: QA_EMAIL_1,
      stage: "LEAD",
    });
    expect(createdClient.email).toBe(QA_EMAIL_1);

    // Mismo teléfono -> 409
    await expectAppError(
      createClient(recepcionSession, {
        fullName: "Otro Cliente Teléfono",
        phone: "+51 999 000 111",
        email: QA_EMAIL_2,
      }),
      409,
      "DUPLICATE_CLIENT",
    );

    // Mismo correo -> 409
    await expectAppError(
      createClient(recepcionSession, {
        fullName: "Otro Cliente Correo",
        phone: "+51999000222",
        email: QA_EMAIL_1.toUpperCase(),
      }),
      409,
      "DUPLICATE_CLIENT",
    );
  });

  it("5. Rendimiento QA: el tablero diario paralelo (Promise.all) responde en menos de 100 ms", async () => {
    const board = await getDailyBoard(adminSession, TEST_DATE);

    expect(board.chairs).toHaveLength(4);
    expect(board.appointments.length).toBeGreaterThanOrEqual(4);
    expect(board.queryTimeMs).toBeLessThan(100);
  });
});