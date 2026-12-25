import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import {
  SERVICE_CATEGORIES,
  updateService,
  type ServiceCategory,
} from "@/modules/admin/admin.service";
import { requireServerSession } from "@/modules/auth/session";

interface RouteContext {
  params: Promise<{ id: string }>;
}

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

    const service = await updateService(session, id, {
      name: typeof body.name === "string" ? body.name : undefined,
      description:
        typeof body.description === "string" ? body.description : undefined,
      durationMin:
        typeof body.durationMin === "number" ? body.durationMin : undefined,
      basePrice: typeof body.basePrice === "number" ? body.basePrice : undefined,
      category: parseOptionalCategory(body.category),
      active: typeof body.active === "boolean" ? body.active : undefined,
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : undefined,
    });

    return NextResponse.json({ service }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}