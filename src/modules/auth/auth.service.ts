import bcrypt from "bcryptjs";
import { badRequest, unauthorized } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "./session";
import { isUserRole, type SessionUser } from "./types";

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  user: SessionUser;
  token: string;
}

export async function loginWithCredentials(
  input: LoginInput,
): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    throw badRequest("Debes ingresar correo y contraseña.", "MISSING_CREDENTIALS");
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      clientProfile: {
        select: { id: true },
      },
    },
  });

  if (!user || !user.active) {
    throw unauthorized("Credenciales inválidas.", "INVALID_CREDENTIALS");
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw unauthorized("Credenciales inválidas.", "INVALID_CREDENTIALS");
  }

  if (!isUserRole(user.role)) {
    throw unauthorized("El usuario tiene un rol no válido.", "INVALID_ROLE");
  }

  const sessionUser: SessionUser = {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    clientId: user.clientProfile?.id ?? null,
  };

  const token = await signSessionToken(sessionUser);

  return { user: sessionUser, token };
}

export async function getFreshSessionUser(
  userId: string,
): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      clientProfile: {
        select: { id: true },
      },
    },
  });

  if (!user || !user.active || !isUserRole(user.role)) {
    return null;
  }

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    clientId: user.clientProfile?.id ?? null,
  };
}