import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { createAppointment } from "@/modules/operations/operations.service";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const raw: unknown = await request.json();

    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    const date = typeof body.date === "string" ? body.date : "";
    const startTime = typeof body.startTime === "string" ? body.startTime : "";
    const serviceCode =
      typeof body.serviceCode === "string" ? body.serviceCode : "";
    const barberId = typeof body.barberId === "string" ? body.barberId : "";
    const chairId = typeof body.chairId === "string" ? body.chairId : "";
    const clientId =
      typeof body.clientId === "string" ? body.clientId : undefined;
    const notes = typeof body.notes === "string" ? body.notes : undefined;

    let discountPercent: number | undefined;
    if (body.discountPercent !== undefined) {
      if (typeof body.discountPercent !== "number") {
        throw badRequest("El porcentaje de descuento debe ser un número.");
      }
      discountPercent = body.discountPercent;
    }

    const appointment = await createAppointment(session, {
      date,
      startTime,
      serviceCode,
      barberId,
      chairId,
      clientId,
      discountPercent,
      notes,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}