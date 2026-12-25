import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import {
  STAFF_ROLES,
  createStaffMember,
  listStaff,
  type StaffRole,
} from "@/modules/admin/admin.service";
import { requireServerSession } from "@/modules/auth/session";

function parseStaffRole(value: unknown): StaffRole {
  if (
    typeof value === "string" &&
    (STAFF_ROLES as readonly string[]).includes(value)
  ) {
    return value as StaffRole;
  }
  throw badRequest("El rol debe ser ADMIN, RECEPCION o BARBERO.");
}

export async function GET(): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const staff = await listStaff(session);
    return NextResponse.json({ staff }, { status: 200 });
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
      typeof body.email !== "string" ||
      typeof body.password !== "string"
    ) {
      throw badRequest(
        "Debes proporcionar nombre, correo y contraseña inicial.",
      );
    }

    const member = await createStaffMember(session, {
      name: body.name,
      email: body.email,
      password: body.password,
      role: parseStaffRole(body.role),
      specialty:
        typeof body.specialty === "string" || body.specialty === null
          ? body.specialty
          : undefined,
      commissionRate:
        typeof body.commissionRate === "number"
          ? body.commissionRate
          : undefined,
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}