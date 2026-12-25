import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import {
  STAFF_ROLES,
  updateStaffMember,
  type StaffRole,
} from "@/modules/admin/admin.service";
import { requireServerSession } from "@/modules/auth/session";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseOptionalStaffRole(value: unknown): StaffRole | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value === "string" &&
    (STAFF_ROLES as readonly string[]).includes(value)
  ) {
    return value as StaffRole;
  }
  throw badRequest("El rol debe ser ADMIN, RECEPCION o BARBERO.");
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

    const member = await updateStaffMember(session, id, {
      name: typeof body.name === "string" ? body.name : undefined,
      role: parseOptionalStaffRole(body.role),
      specialty:
        typeof body.specialty === "string" || body.specialty === null
          ? body.specialty
          : undefined,
      commissionRate:
        typeof body.commissionRate === "number"
          ? body.commissionRate
          : undefined,
      active: typeof body.active === "boolean" ? body.active : undefined,
      newPassword:
        typeof body.newPassword === "string" ? body.newPassword : undefined,
    });

    return NextResponse.json({ member }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}