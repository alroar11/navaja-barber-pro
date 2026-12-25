import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import {
  closeCashRegister,
  getDailyCashSummary,
} from "@/modules/cash/cash.service";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? undefined;

    const summary = await getDailyCashSummary(session, date);
    return NextResponse.json(summary, { status: 200 });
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
      typeof body.date !== "string" ||
      typeof body.openingBalance !== "number" ||
      typeof body.countedCash !== "number"
    ) {
      throw badRequest(
        "Debes enviar fecha (YYYY-MM-DD), fondo inicial y efectivo contado.",
      );
    }

    const closing = await closeCashRegister(session, {
      date: body.date,
      openingBalance: body.openingBalance,
      countedCash: body.countedCash,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      settleCommissions:
        typeof body.settleCommissions === "boolean"
          ? body.settleCommissions
          : false,
    });

    return NextResponse.json({ closing }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}