import {
  badRequest,
  conflict,
  forbidden,
  getPrismaUniqueTargets,
  isPrismaUniqueError,
  notFound,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getShopSettings } from "@/modules/admin/admin.service";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";
import {
  COMMISSION_RATE,
  MAX_AUTO_DISCOUNT_PERCENT,
  addMinutesToTime,
  getTodayISO,
  isAppointmentStatus,
  isChairStatus,
  isPaymentMethod,
  isValidISODate,
  isValidTimeHHmm,
  roundMoney,
  type AppointmentStatus,
  type ChairStatus,
  type PaymentMethod,
} from "./catalog";

export interface CreateAppointmentInput {
  date: string;
  startTime: string;
  serviceCode: string;
  clientId?: string;
  barberId: string;
  chairId: string;
  discountPercent?: number;
  notes?: string;
}

export interface RegisterPaymentInput {
  appointmentId: string;
  method: PaymentMethod;
  voucherCode: string;
  amount?: number;
}

export async function getDailyBoard(session: SessionUser, dateParam?: string) {
  assertRole(session, ["ADMIN", "RECEPCION", "BARBERO"]);

  const date = dateParam?.trim() || getTodayISO();
  if (!isValidISODate(date)) {
    throw badRequest("La fecha debe tener formato YYYY-MM-DD.", "INVALID_DATE");
  }

  const startedAt = performance.now();
  const isBarber = session.role === "BARBERO";

  const [chairs, appointments, barbers, clients, services, settings] =
    await Promise.all([
      prisma.chair.findMany({
        include: {
          barber: {
            select: { id: true, name: true, email: true, specialty: true },
          },
        },
        orderBy: { code: "asc" },
      }),
      prisma.appointment.findMany({
        where: {
          date,
          ...(isBarber ? { barberId: session.userId } : {}),
        },
        include: {
          client: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
              stage: true,
              notes: true,
            },
          },
          barber: {
            select: { id: true, name: true, email: true, specialty: true },
          },
          chair: {
            select: {
              id: true,
              code: true,
              name: true,
              zone: true,
              status: true,
            },
          },
          payment: {
            include: {
              approvedBy: {
                select: { id: true, name: true },
              },
            },
          },
          commission: true,
        },
        orderBy: [{ startTime: "asc" }],
      }),
      prisma.user.findMany({
        where: { role: "BARBERO", active: true },
        select: {
          id: true,
          name: true,
          email: true,
          specialty: true,
          commissionRate: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.client.findMany({
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          stage: true,
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.service.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      getShopSettings(),
    ]);

  const metrics = {
    totalAppointments: appointments.length,
    completedAppointments: appointments.filter((a) => a.status === "COMPLETADA")
      .length,
    pendingApprovalDiscounts: appointments.filter((a) => a.approvalRequired)
      .length,
    pendingVouchers: appointments.filter(
      (a) => a.payment?.status === "REGISTRADO",
    ).length,
    approvedRevenue: roundMoney(
      appointments
        .filter((a) => a.payment?.status === "APROBADO")
        .reduce((sum, a) => sum + (a.payment?.amount ?? 0), 0),
    ),
    blockedCommissions: roundMoney(
      appointments
        .filter((a) => a.commission?.status === "BLOQUEADA")
        .reduce((sum, a) => sum + (a.commission?.amount ?? 0), 0),
    ),
    releasedCommissions: roundMoney(
      appointments
        .filter((a) => a.commission?.status === "LIBERADA")
        .reduce((sum, a) => sum + (a.commission?.amount ?? 0), 0),
    ),
  };

  const queryTimeMs = Number((performance.now() - startedAt).toFixed(2));

  return {
    date,
    chairs,
    appointments,
    barbers,
    clients,
    services,
    settings,
    metrics,
    queryTimeMs,
  };
}

export async function updateChairStatus(
  session: SessionUser,
  chairId: string,
  status: ChairStatus,
) {
  assertRole(session, ["ADMIN", "RECEPCION", "BARBERO"]);

  if (!isChairStatus(status)) {
    throw badRequest(
      "El estado del sillón no es válido.",
      "INVALID_CHAIR_STATUS",
    );
  }

  const chair = await prisma.chair.findUnique({ where: { id: chairId } });
  if (!chair) {
    throw notFound("El sillón solicitado no existe.", "CHAIR_NOT_FOUND");
  }

  if (session.role === "BARBERO" && chair.barberId !== session.userId) {
    throw forbidden(
      "Solo puedes cambiar el estado de los sillones asignados a ti.",
    );
  }

  return prisma.chair.update({
    where: { id: chairId },
    data: { status },
    include: {
      barber: { select: { id: true, name: true, email: true, specialty: true } },
    },
  });
}

export async function createAppointment(
  session: SessionUser,
  input: CreateAppointmentInput,
) {
  assertRole(session, ["ADMIN", "RECEPCION", "CLIENTE"]);

  if (!isValidISODate(input.date)) {
    throw badRequest("La fecha debe tener formato YYYY-MM-DD.", "INVALID_DATE");
  }
  if (!isValidTimeHHmm(input.startTime)) {
    throw badRequest(
      "La hora de inicio debe tener formato HH:mm.",
      "INVALID_TIME",
    );
  }

  const discountPercent = input.discountPercent ?? 0;
  if (
    typeof discountPercent !== "number" ||
    Number.isNaN(discountPercent) ||
    discountPercent < 0 ||
    discountPercent > 100
  ) {
    throw badRequest(
      "El descuento debe estar entre 0% y 100%.",
      "INVALID_DISCOUNT",
    );
  }

  let resolvedClientId: string;
  if (session.role === "CLIENTE") {
    if (!session.clientId) {
      throw forbidden(
        "Tu cuenta de cliente no tiene un perfil CRM vinculado.",
      );
    }
    if (input.clientId && input.clientId !== session.clientId) {
      throw forbidden(
        "Un cliente solo puede crear reservas para su propio perfil.",
      );
    }
    if (discountPercent > 0) {
      throw forbidden("Un cliente no puede aplicarse descuentos manuales.");
    }
    resolvedClientId = session.clientId;
  } else {
    if (!input.clientId) {
      throw badRequest(
        "Debes seleccionar un cliente para la reserva.",
        "MISSING_CLIENT",
      );
    }
    resolvedClientId = input.clientId;
  }

  const [service, client, barber, chair] = await Promise.all([
    prisma.service.findUnique({
      where: { code: input.serviceCode.trim() },
    }),
    prisma.client.findUnique({
      where: { id: resolvedClientId },
      select: { id: true },
    }),
    prisma.user.findUnique({
      where: { id: input.barberId },
      select: { id: true, role: true, active: true, commissionRate: true },
    }),
    prisma.chair.findUnique({
      where: { id: input.chairId },
      select: { id: true, status: true },
    }),
  ]);

  if (!service) {
    throw badRequest(
      "El servicio seleccionado no existe en el catálogo.",
      "INVALID_SERVICE",
    );
  }
  if (!service.active) {
    throw badRequest(
      "El servicio seleccionado se encuentra inactivo en el catálogo.",
      "SERVICE_INACTIVE",
    );
  }
  if (!client) {
    throw notFound("El cliente especificado no existe.", "CLIENT_NOT_FOUND");
  }
  if (!barber || barber.role !== "BARBERO" || !barber.active) {
    throw badRequest(
      "El barbero seleccionado no está disponible.",
      "INVALID_BARBER",
    );
  }
  if (!chair) {
    throw notFound("El sillón especificado no existe.", "CHAIR_NOT_FOUND");
  }
  if (chair.status === "MANTENIMIENTO") {
    throw conflict(
      "El sillón seleccionado se encuentra en mantenimiento.",
      "CHAIR_IN_MAINTENANCE",
    );
  }

  const endTime = addMinutesToTime(input.startTime, service.durationMin);
  const netPrice = roundMoney(service.basePrice * (1 - discountPercent / 100));
  const effectiveRate = barber.commissionRate ?? COMMISSION_RATE;
  const commissionAmount = roundMoney(netPrice * effectiveRate);
  const approvalRequired =
    discountPercent > MAX_AUTO_DISCOUNT_PERCENT && session.role !== "ADMIN";

  try {
    return await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.create({
        data: {
          date: input.date,
          startTime: input.startTime,
          endTime,
          serviceCode: service.code,
          serviceName: service.name,
          durationMin: service.durationMin,
          basePrice: service.basePrice,
          discountPercent,
          netPrice,
          approvalRequired,
          status: "CONFIRMADA",
          notes: input.notes?.trim() || null,
          clientId: resolvedClientId,
          barberId: input.barberId,
          chairId: input.chairId,
          createdById: session.userId,
        },
      });

      await tx.commission.create({
        data: {
          appointmentId: appointment.id,
          barberId: input.barberId,
          rate: effectiveRate,
          amount: commissionAmount,
          status: "BLOQUEADA",
        },
      });

      return tx.appointment.findUniqueOrThrow({
        where: { id: appointment.id },
        include: {
          client: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
          barber: { select: { id: true, name: true, email: true } },
          chair: { select: { id: true, code: true, name: true, status: true } },
          payment: true,
          commission: true,
        },
      });
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      const fields = getPrismaUniqueTargets(error);
      throw conflict(
        "Conflicto de agenda: el barbero o el sillón ya están reservados en ese horario.",
        "SLOT_CONFLICT",
        { fields },
      );
    }
    throw error;
  }
}

export async function updateAppointmentStatus(
  session: SessionUser,
  appointmentId: string,
  nextStatus: AppointmentStatus,
) {
  assertRole(session, ["ADMIN", "RECEPCION", "BARBERO"]);

  if (!isAppointmentStatus(nextStatus)) {
    throw badRequest(
      "El estado de cita indicado no es válido.",
      "INVALID_STATUS",
    );
  }

  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        payment: true,
        commission: true,
        chair: true,
      },
    });

    if (!appointment) {
      throw notFound("La cita solicitada no existe.", "APPOINTMENT_NOT_FOUND");
    }

    if (
      session.role === "BARBERO" &&
      appointment.barberId !== session.userId
    ) {
      throw forbidden(
        "Un barbero solo puede gestionar el estado de sus propias citas.",
        "BARBER_ISOLATION_VIOLATION",
      );
    }

    if (appointment.status === "CANCELADA" && nextStatus !== "CANCELADA") {
      throw badRequest(
        "No se puede reactivar una cita cancelada.",
        "APPOINTMENT_CANCELLED",
      );
    }

    await tx.appointment.update({
      where: { id: appointmentId },
      data: { status: nextStatus },
    });

    if (
      nextStatus === "EN_ATENCION" &&
      appointment.chair.status !== "MANTENIMIENTO"
    ) {
      await tx.chair.update({
        where: { id: appointment.chairId },
        data: { status: "OCUPADO" },
      });
    } else if (
      (nextStatus === "COMPLETADA" || nextStatus === "CANCELADA") &&
      appointment.chair.status === "OCUPADO"
    ) {
      await tx.chair.update({
        where: { id: appointment.chairId },
        data: { status: "DISPONIBLE" },
      });
    }

    // Candado financiero: solo libera comisión si cita === COMPLETADA Y pago === APROBADO
    if (
      nextStatus === "COMPLETADA" &&
      appointment.payment?.status === "APROBADO" &&
      appointment.commission &&
      appointment.commission.status === "BLOQUEADA"
    ) {
      await tx.commission.update({
        where: { id: appointment.commission.id },
        data: {
          status: "LIBERADA",
          releasedAt: new Date(),
        },
      });
    }

    return tx.appointment.findUniqueOrThrow({
      where: { id: appointmentId },
      include: {
        client: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
        barber: { select: { id: true, name: true, email: true } },
        chair: { select: { id: true, code: true, name: true, status: true } },
        payment: true,
        commission: true,
      },
    });
  });
}

export async function registerPayment(
  session: SessionUser,
  input: RegisterPaymentInput,
) {
  assertRole(session, ["ADMIN", "RECEPCION", "CLIENTE"]);

  if (!isPaymentMethod(input.method)) {
    throw badRequest(
      "El método de pago no es válido.",
      "INVALID_PAYMENT_METHOD",
    );
  }

  const voucherCode = input.voucherCode.trim().toUpperCase();
  if (voucherCode.length < 4) {
    throw badRequest(
      "El código de voucher debe tener al menos 4 caracteres.",
      "INVALID_VOUCHER_CODE",
    );
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id: input.appointmentId },
    include: { payment: true },
  });

  if (!appointment) {
    throw notFound(
      "La cita asociada al pago no existe.",
      "APPOINTMENT_NOT_FOUND",
    );
  }

  if (
    session.role === "CLIENTE" &&
    appointment.clientId !== session.clientId
  ) {
    throw forbidden(
      "Solo puedes registrar vouchers para tus propias citas.",
      "CLIENT_ISOLATION_VIOLATION",
    );
  }

  if (appointment.status === "CANCELADA") {
    throw badRequest("No se puede registrar un pago sobre una cita cancelada.");
  }

  if (appointment.payment) {
    throw conflict(
      "Esta cita ya tiene un pago registrado.",
      "PAYMENT_ALREADY_EXISTS",
    );
  }

  const amount =
    input.amount !== undefined
      ? roundMoney(input.amount)
      : appointment.netPrice;
  if (typeof amount !== "number" || Number.isNaN(amount) || amount <= 0) {
    throw badRequest("El monto del pago debe ser mayor a 0.", "INVALID_AMOUNT");
  }

  try {
    return await prisma.payment.create({
      data: {
        appointmentId: appointment.id,
        amount,
        method: input.method,
        voucherCode,
        status: "REGISTRADO",
        registeredById: session.userId,
      },
      include: {
        appointment: {
          include: {
            commission: true,
          },
        },
      },
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      throw conflict(
        `El código de voucher "${voucherCode}" ya fue utilizado anteriormente.`,
        "DUPLICATE_VOUCHER",
        { voucherCode },
      );
    }
    throw error;
  }
}

export async function approvePayment(session: SessionUser, paymentId: string) {
  assertRole(session, ["ADMIN", "RECEPCION"]);

  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        appointment: {
          include: {
            commission: true,
          },
        },
      },
    });

    if (!payment) {
      throw notFound("El pago solicitado no existe.", "PAYMENT_NOT_FOUND");
    }

    if (payment.status === "APROBADO") {
      throw conflict(
        "Este pago ya se encuentra aprobado.",
        "PAYMENT_ALREADY_APPROVED",
      );
    }

    await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: "APROBADO",
        approvedById: session.userId,
        approvedAt: new Date(),
      },
    });

    // Candado financiero: libera la comisión únicamente si la cita ya está COMPLETADA
    if (
      payment.appointment.status === "COMPLETADA" &&
      payment.appointment.commission &&
      payment.appointment.commission.status === "BLOQUEADA"
    ) {
      await tx.commission.update({
        where: { id: payment.appointment.commission.id },
        data: {
          status: "LIBERADA",
          releasedAt: new Date(),
        },
      });
    }

    return tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
      include: {
        approvedBy: { select: { id: true, name: true } },
        appointment: {
          include: {
            client: { select: { id: true, fullName: true } },
            barber: { select: { id: true, name: true } },
            chair: { select: { id: true, code: true, name: true } },
            commission: true,
          },
        },
      },
    });
  });
}