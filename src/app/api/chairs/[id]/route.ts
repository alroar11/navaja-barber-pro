import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { isChairStatus } from "@/modules/operations/catalog";
import { updateChairStatus } from "@/modules/operations/operations.service";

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
    if (!isChairStatus(body.status)) {
      throw badRequest(
        "El estado del sillón debe ser DISPONIBLE, OCUPADO o MANTENIMIENTO.",
      );
    }

    const chair = await updateChairStatus(session, id, body.status);
    return NextResponse.json({ chair }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}