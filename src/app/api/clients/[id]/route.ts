import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import {
  CLIENT_STAGES,
  updateClient,
  type ClientStage,
} from "@/modules/crm/crm.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseOptionalStage(value: unknown): ClientStage | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value === "string" &&
    (CLIENT_STAGES as readonly string[]).includes(value)
  ) {
    return value as ClientStage;
  }
  throw badRequest("La etapa CRM seleccionada no es válida.");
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

    const client = await updateClient(session, id, {
      fullName: typeof body.fullName === "string" ? body.fullName : undefined,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      email: typeof body.email === "string" ? body.email : undefined,
      stage: parseOptionalStage(body.stage),
      notes:
        typeof body.notes === "string" || body.notes === null
          ? body.notes
          : undefined,
    });

    return NextResponse.json({ client }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}