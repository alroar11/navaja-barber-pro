import { NextResponse } from "next/server";
import { badRequest, toErrorResponse } from "@/lib/errors";
import { loginWithCredentials } from "@/modules/auth/auth.service";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const raw: unknown = await request.json();
    if (typeof raw !== "object" || raw === null) {
      throw badRequest("El cuerpo de la solicitud debe ser un objeto JSON.");
    }

    const body = raw as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";

    const { user, token } = await loginWithCredentials({ email, password });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}