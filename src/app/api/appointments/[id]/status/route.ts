import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { isAppointmentStatus } from "@/modules/operations/catalog";
import { updateAppointmentStatus } from "@/modules/operations/operations.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const { id } = await context.params;
    const raw: unknown = await request.json();

    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    if (!isAppointmentStatus(body.status)) {
      throw badRequest("El estado de cita indicado no es válido.");
    }

    const appointment = await updateAppointmentStatus(session, id, body.status);
    return NextResponse.json({ appointment }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}