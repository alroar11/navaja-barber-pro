import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { clearSessionCookie } from "@/modules/auth/session";

export async function POST(): Promise<NextResponse> {
  try {
    await clearSessionCookie();
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}