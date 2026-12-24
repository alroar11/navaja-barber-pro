import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import {
  CLIENT_STAGES,
  createClient,
  listClients,
  type ClientStage,
} from "@/modules/crm/crm.service";

function parseStage(value: unknown): ClientStage | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value === "string" &&
    (CLIENT_STAGES as readonly string[]).includes(value)
  ) {
    return value as ClientStage;
  }
  throw badRequest("La etapa CRM seleccionada no es válida.");
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? undefined;

    const clients = await listClients(session, query);
    return NextResponse.json({ clients }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const raw: unknown = await request.json();
    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    const fullName = typeof body.fullName === "string" ? body.fullName : "";
    const phone = typeof body.phone === "string" ? body.phone : "";
    const email = typeof body.email === "string" ? body.email : "";
    const stage = parseStage(body.stage);
    const notes = typeof body.notes === "string" ? body.notes : undefined;

    const client = await createClient(session, {
      fullName,
      phone,
      email,
      stage,
      notes,
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}