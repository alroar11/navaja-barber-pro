import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import {
  getShopSettings,
  updateShopSettings,
} from "@/modules/admin/admin.service";
import { requireServerSession } from "@/modules/auth/session";

export async function GET(): Promise<NextResponse> {
  try {
    const settings = await getShopSettings();
    return NextResponse.json({ settings }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const raw: unknown = await request.json();

    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;

    const settings = await updateShopSettings(session, {
      shopName: typeof body.shopName === "string" ? body.shopName : undefined,
      tagline: typeof body.tagline === "string" ? body.tagline : undefined,
      logoDataUrl:
        typeof body.logoDataUrl === "string" || body.logoDataUrl === null
          ? body.logoDataUrl
          : undefined,
      address: typeof body.address === "string" ? body.address : undefined,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      openHour: typeof body.openHour === "string" ? body.openHour : undefined,
      closeHour: typeof body.closeHour === "string" ? body.closeHour : undefined,
      defaultCommissionRate:
        typeof body.defaultCommissionRate === "number"
          ? body.defaultCommissionRate
          : undefined,
    });

    return NextResponse.json({ settings }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}