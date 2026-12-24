import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { isPaymentMethod } from "@/modules/operations/catalog";
import { registerPayment } from "@/modules/operations/operations.service";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const raw: unknown = await request.json();

    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    const appointmentId =
      typeof body.appointmentId === "string" ? body.appointmentId : "";
    const voucherCode =
      typeof body.voucherCode === "string" ? body.voucherCode : "";

    if (!isPaymentMethod(body.method)) {
      throw badRequest("El método de pago indicado no es válido.");
    }

    let amount: number | undefined;
    if (body.amount !== undefined) {
      if (typeof body.amount !== "number") {
        throw badRequest("El monto del pago debe ser un número.");
      }
      amount = body.amount;
    }

    const payment = await registerPayment(session, {
      appointmentId,
      method: body.method,
      voucherCode,
      amount,
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}