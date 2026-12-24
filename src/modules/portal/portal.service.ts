import { forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";
import { SERVICE_CATALOG } from "@/modules/operations/catalog";

export async function getClientPortalOverview(session: SessionUser) {
  assertRole(session, ["CLIENTE"]);

  if (!session.clientId) {
    throw forbidden("Tu cuenta de cliente no está vinculada a un perfil CRM.");
  }

  const [client, appointments, barbers, chairs] = await Promise.all([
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
        barber: { select: { id: true, name: true } },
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
      select: { id: true, name: true },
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
  ]);

  if (!client) {
    throw notFound("No se encontró tu perfil de cliente.", "CLIENT_NOT_FOUND");
  }

  return {
    client,
    appointments,
    barbers,
    chairs,
    services: SERVICE_CATALOG,
  };
}import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { loginWithCredentials } from "@/modules/auth/auth.service";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const raw: unknown = await request.json();
    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";

    const { user, token } = await loginWithCredentials({ email, password });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}