import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { getDailyBoard } from "@/modules/operations/operations.service";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? undefined;

    const board = await getDailyBoard(session, date);
    return NextResponse.json(board, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}