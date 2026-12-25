import {
  badRequest,
  conflict,
  forbidden,
  isPrismaUniqueError,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";
import {
  getTodayISO,
  isValidISODate,
  roundMoney,
} from "@/modules/operations/catalog";

export interface CloseCashInput {
  date: string;
  openingBalance: number;
  countedCash: number;
  notes?: string;
  settleCommissions?: boolean;
}

export interface BarberCommissionSummary {
  barberId: string;
  barberName: string;
  completedCount: number;
  releasedAmount: number;
  paidAmount: number;
  blockedAmount: number;
}

async function computeDailySnapshot(date: string) {
  const appointments = await prisma.appointment.findMany({
    where: { date },
    include: {
      barber: { select: { id: true, name: true } },
      payment: true,
      commission: true,
    },
    orderBy: { startTime: "asc" },
  });

  let totalCash = 0;
  let totalYape = 0;
  let totalPlin = 0;
  let totalCard = 0;
  let totalTransfer = 0;
  let approvedPaymentsCount = 0;
  let pendingVouchersCount = 0;
  let releasedCommissions = 0;
  let paidCommissions = 0;
  let blockedCommissions = 0;

  const barberMap = new Map<string, BarberCommissionSummary>();

  for (const appt of appointments) {
    if (appt.payment) {
      if (appt.payment.status === "APROBADO") {
        approvedPaymentsCount += 1;
        switch (appt.payment.method) {
          case "EFECTIVO":
            totalCash += appt.payment.amount;
            break;
          case "YAPE":
            totalYape += appt.payment.amount;
            break;
          case "PLIN":
            totalPlin += appt.payment.amount;
            break;
          case "TARJETA":
            totalCard += appt.payment.amount;
            break;
          case "TRANSFERENCIA":
            totalTransfer += appt.payment.amount;
            break;
        }
      } else if (appt.payment.status === "REGISTRADO") {
        pendingVouchersCount += 1;
      }
    }

    if (appt.commission) {
      const entry = barberMap.get(appt.barberId) ?? {
        barberId: appt.barberId,
        barberName: appt.barber.name,
        completedCount: 0,
        releasedAmount: 0,
        paidAmount: 0,
        blockedAmount: 0,
      };

      if (appt.status === "COMPLETADA") {
        entry.completedCount += 1;
      }

      if (appt.commission.status === "LIBERADA") {
        releasedCommissions += appt.commission.amount;
        entry.releasedAmount = roundMoney(
          entry.releasedAmount + appt.commission.amount,
        );
      } else if (appt.commission.status === "PAGADA") {
        paidCommissions += appt.commission.amount;
        entry.paidAmount = roundMoney(
          entry.paidAmount + appt.commission.amount,
        );
      } else {
        blockedCommissions += appt.commission.amount;
        entry.blockedAmount = roundMoney(
          entry.blockedAmount + appt.commission.amount,
        );
      }

      barberMap.set(appt.barberId, entry);
    }
  }

  totalCash = roundMoney(totalCash);
  totalYape = roundMoney(totalYape);
  totalPlin = roundMoney(totalPlin);
  totalCard = roundMoney(totalCard);
  totalTransfer = roundMoney(totalTransfer);

  const totalRevenue = roundMoney(
    totalCash + totalYape + totalPlin + totalCard + totalTransfer,
  );
  releasedCommissions = roundMoney(releasedCommissions);
  paidCommissions = roundMoney(paidCommissions);
  blockedCommissions = roundMoney(blockedCommissions);

  const totalEarnedCommissions = roundMoney(
    releasedCommissions + paidCommissions,
  );
  const netForShop = roundMoney(totalRevenue - totalEarnedCommissions);

  const activeAppointmentsCount = appointments.filter(
    (a) => a.status !== "CANCELADA",
  ).length;
  const completedAppointmentsCount = appointments.filter(
    (a) => a.status === "COMPLETADA",
  ).length;

  return {
    totalCash,
    totalYape,
    totalPlin,
    totalCard,
    totalTransfer,
    totalRevenue,
    releasedCommissions,
    paidCommissions,
    blockedCommissions,
    netForShop,
    appointmentsCount: activeAppointmentsCount,
    completedAppointmentsCount,
    approvedPaymentsCount,
    pendingVouchersCount,
    barberBreakdown: Array.from(barberMap.values()).sort((a, b) =>
      a.barberName.localeCompare(b.barberName),
    ),
  };
}

export async function getDailyCashSummary(
  session: SessionUser,
  dateParam?: string,
) {
  assertRole(session, ["ADMIN", "RECEPCION"]);

  const date = dateParam?.trim() || getTodayISO();
  if (!isValidISODate(date)) {
    throw badRequest("La fecha debe tener formato YYYY-MM-DD.", "INVALID_DATE");
  }

  const [snapshot, existingClosing, history] = await Promise.all([
    computeDailySnapshot(date),
    prisma.cashClosing.findUnique({
      where: { date },
      include: {
        closedBy: { select: { id: true, name: true, role: true } },
      },
    }),
    prisma.cashClosing.findMany({
      take: 14,
      orderBy: { date: "desc" },
      include: {
        closedBy: { select: { id: true, name: true, role: true } },
      },
    }),
  ]);

  return {
    date,
    snapshot,
    closing: existingClosing,
    history,
  };
}

export async function closeCashRegister(
  session: SessionUser,
  input: CloseCashInput,
) {
  assertRole(session, ["ADMIN", "RECEPCION"]);

  const date = input.date.trim();
  if (!isValidISODate(date)) {
    throw badRequest("La fecha debe tener formato YYYY-MM-DD.", "INVALID_DATE");
  }

  const openingBalance = roundMoney(input.openingBalance);
  const countedCash = roundMoney(input.countedCash);

  if (
    typeof openingBalance !== "number" ||
    Number.isNaN(openingBalance) ||
    openingBalance < 0
  ) {
    throw badRequest(
      "El fondo inicial de caja debe ser un monto igual o mayor a 0.",
      "INVALID_OPENING_BALANCE",
    );
  }

  if (
    typeof countedCash !== "number" ||
    Number.isNaN(countedCash) ||
    countedCash < 0
  ) {
    throw badRequest(
      "El efectivo contado en caja debe ser un monto igual o mayor a 0.",
      "INVALID_COUNTED_CASH",
    );
  }

  const settleCommissions = Boolean(input.settleCommissions);
  if (settleCommissions && session.role !== "ADMIN") {
    throw forbidden(
      "Solo el rol ADMIN puede liquidar y marcar comisiones como PAGADAS al cerrar caja.",
      "ADMIN_REQUIRED_FOR_SETTLEMENT",
    );
  }

  const snapshot = await computeDailySnapshot(date);
  const expectedCash = roundMoney(openingBalance + snapshot.totalCash);
  const cashDifference = roundMoney(countedCash - expectedCash);

  try {
    return await prisma.$transaction(async (tx) => {
      if (settleCommissions) {
        await tx.commission.updateMany({
          where: {
            status: "LIBERADA",
            appointment: { date },
          },
          data: {
            status: "PAGADA",
            paidAt: new Date(),
          },
        });
      }

      return tx.cashClosing.create({
        data: {
          date,
          openingBalance,
          totalCash: snapshot.totalCash,
          totalYape: snapshot.totalYape,
          totalPlin: snapshot.totalPlin,
          totalCard: snapshot.totalCard,
          totalTransfer: snapshot.totalTransfer,
          totalRevenue: snapshot.totalRevenue,
          expectedCash,
          countedCash,
          cashDifference,
          releasedCommissions: roundMoney(
            snapshot.releasedCommissions + snapshot.paidCommissions,
          ),
          blockedCommissions: snapshot.blockedCommissions,
          netForShop: snapshot.netForShop,
          appointmentsCount: snapshot.appointmentsCount,
          approvedPaymentsCount: snapshot.approvedPaymentsCount,
          commissionsSettled: settleCommissions,
          notes: input.notes?.trim() || null,
          closedById: session.userId,
        },
        include: {
          closedBy: { select: { id: true, name: true, role: true } },
        },
      });
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      throw conflict(
        `La caja del ${date} ya cuenta con un cierre oficial registrado.`,
        "CASH_ALREADY_CLOSED",
      );
    }
    throw error;
  }
}