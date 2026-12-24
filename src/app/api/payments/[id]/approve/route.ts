import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { approvePayment } from "@/modules/operations/operations.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  _request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const { id } = await context.params;

    const payment = await approvePayment(session, id);
    return NextResponse.json({ payment }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}