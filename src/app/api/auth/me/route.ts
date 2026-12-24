import { NextResponse } from "next/server";
import { toErrorResponse, unauthorized } from "@/lib/errors";
import { getFreshSessionUser } from "@/modules/auth/auth.service";
import { requireServerSession } from "@/modules/auth/session";

export async function GET(): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const user = await getFreshSessionUser(session.userId);

    if (!user) {
      throw unauthorized("La sesión ya no es válida.");
    }

    return NextResponse.json({ user }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}