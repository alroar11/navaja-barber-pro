import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import {
  SERVICE_CATEGORIES,
  createService,
  listActiveServices,
  listAllServicesForAdmin,
  type ServiceCategory,
} from "@/modules/admin/admin.service";
import { requireServerSession } from "@/modules/auth/session";

function parseOptionalCategory(value: unknown): ServiceCategory | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value === "string" &&
    (SERVICE_CATEGORIES as readonly string[]).includes(value)
  ) {
    return value as ServiceCategory;
  }
  throw badRequest("La categoría del servicio no es válida.");
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    if (includeInactive) {
      const session = await requireServerSession();
      const services = await listAllServicesForAdmin(session);
      return NextResponse.json({ services }, { status: 200 });
    }

    const services = await listActiveServices();
    return NextResponse.json({ services }, { status: 200 });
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

    if (
      typeof body.name !== "string" ||
      typeof body.description !== "string" ||
      typeof body.durationMin !== "number" ||
      typeof body.basePrice !== "number"
    ) {
      throw badRequest(
        "Debes enviar nombre, descripción, duración (minutos) y precio base válidos.",
      );
    }

    const service = await createService(session, {
      code: typeof body.code === "string" ? body.code : undefined,
      name: body.name,
      description: body.description,
      durationMin: body.durationMin,
      basePrice: body.basePrice,
      category: parseOptionalCategory(body.category),
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : undefined,
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}