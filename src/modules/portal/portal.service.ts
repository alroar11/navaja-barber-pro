import { forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getShopSettings } from "@/modules/admin/admin.service";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";

export async function getClientPortalOverview(session: SessionUser) {
  assertRole(session, ["CLIENTE"]);

  if (!session.clientId) {
    throw forbidden("Tu cuenta de cliente no está vinculada a un perfil CRM.");
  }

  const [client, appointments, barbers, chairs, services, settings] =
    await Promise.all([
      prisma.client.findUnique({
        where: { id: session.clientId },
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          stage: true,
          notes: true,
        },
      }),
      prisma.appointment.findMany({
        where: { clientId: session.clientId },
        include: {
          barber: { select: { id: true, name: true, specialty: true } },
          chair: { select: { id: true, code: true, name: true, zone: true } },
          payment: {
            select: {
              id: true,
              amount: true,
              method: true,
              voucherCode: true,
              status: true,
              approvedAt: true,
            },
          },
        },
        orderBy: [{ date: "desc" }, { startTime: "desc" }],
      }),
      prisma.user.findMany({
        where: { role: "BARBERO", active: true },
        select: { id: true, name: true, specialty: true },
        orderBy: { name: "asc" },
      }),
      prisma.chair.findMany({
        where: { status: { not: "MANTENIMIENTO" } },
        select: {
          id: true,
          code: true,
          name: true,
          zone: true,
          status: true,
          barberId: true,
        },
        orderBy: { code: "asc" },
      }),
      prisma.service.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      getShopSettings(),
    ]);

  if (!client) {
    throw notFound("No se encontró tu perfil de cliente.", "CLIENT_NOT_FOUND");
  }

  return {
    client,
    appointments,
    barbers,
    chairs,
    services,
    settings,
  };
}