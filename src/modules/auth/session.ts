import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { forbidden, unauthorized } from "@/lib/errors";
import { isUserRole, type SessionUser, type UserRole } from "./types";

export const SESSION_COOKIE_NAME = "navaja_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 horas

function getJwtSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ??
    "navaja-barber-pro-dev-secret-2026-clave-robusta-32-chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role,
    clientId: user.clientId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());

    if (
      typeof payload.userId !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string" ||
      !isUserRole(payload.role)
    ) {
      return null;
    }

    const clientId =
      typeof payload.clientId === "string" ? payload.clientId : null;

    return {
      userId: payload.userId,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      clientId,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifySessionToken(token);
}

export async function requireServerSession(): Promise<SessionUser> {
  const session = await getServerSession();
  if (!session) {
    throw unauthorized();
  }
  return session;
}

export function assertRole(
  session: SessionUser | null,
  allowedRoles: readonly UserRole[],
): asserts session is SessionUser {
  if (!session) {
    throw unauthorized();
  }

  if (!allowedRoles.includes(session.role)) {
    throw forbidden(
      `El rol ${session.role} no tiene permisos para ejecutar esta operación.`,
    );
  }
}