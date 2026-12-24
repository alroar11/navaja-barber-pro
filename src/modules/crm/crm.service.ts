import {
  badRequest,
  conflict,
  getPrismaUniqueTargets,
  isPrismaUniqueError,
  notFound,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";

export const CLIENT_STAGES = ["LEAD", "ACTIVO", "VIP", "INACTIVO"] as const;
export type ClientStage = (typeof CLIENT_STAGES)[number];

export interface CreateClientInput {
  fullName: string;
  phone: string;
  email: string;
  stage?: ClientStage;
  notes?: string;
}

export interface UpdateClientInput {
  fullName?: string;
  phone?: string;
  email?: string;
  stage?: ClientStage;
  notes?: string | null;
}

function isClientStage(value: unknown): value is ClientStage {
  return (
    typeof value === "string" &&
    (CLIENT_STAGES as readonly string[]).includes(value)
  );
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function normalizePhone(raw: string): string {
  return raw.trim().replace(/\s+/g, "");
}

export async function listClients(session: SessionUser, query?: string) {
  assertRole(session, ["ADMIN", "RECEPCION", "BARBERO"]);

  const search = query?.trim();

  return prisma.client.findMany({
    where: search
      ? {
          OR: [
            { fullName: { contains: search } },
            { phone: { contains: search } },
            { email: { contains: search.toLowerCase() } },
          ],
        }
      : undefined,
    include: {
      _count: {
        select: { appointments: true },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function createClient(
  session: SessionUser,
  input: CreateClientInput,
) {
  assertRole(session, ["ADMIN", "RECEPCION"]);

  const fullName = input.fullName.trim();
  const phone = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);
  const stage: ClientStage = input.stage ?? "LEAD";
  const notes = input.notes?.trim() || null;

  if (fullName.length < 2) {
    throw badRequest("El nombre completo debe tener al menos 2 caracteres.");
  }
  if (phone.length < 6) {
    throw badRequest("El teléfono ingresado no es válido.");
  }
  if (!email.includes("@")) {
    throw badRequest("El correo electrónico ingresado no es válido.");
  }
  if (!isClientStage(stage)) {
    throw badRequest("La etapa CRM seleccionada no es válida.");
  }

  const existing = await prisma.client.findFirst({
    where: {
      OR: [{ phone }, { email }],
    },
    select: { id: true, phone: true, email: true },
  });

  if (existing) {
    const duplicatedField = existing.phone === phone ? "teléfono" : "correo";
    throw conflict(
      `Ya existe un cliente registrado con ese ${duplicatedField}.`,
      "DUPLICATE_CLIENT",
      { field: duplicatedField },
    );
  }

  try {
    return await prisma.client.create({
      data: {
        fullName,
        phone,
        email,
        stage,
        notes,
      },
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      const targets = getPrismaUniqueTargets(error);
      throw conflict(
        "Ya existe un cliente con el mismo teléfono o correo electrónico.",
        "DUPLICATE_CLIENT",
        { fields: targets },
      );
    }
    throw error;
  }
}

export async function updateClient(
  session: SessionUser,
  clientId: string,
  input: UpdateClientInput,
) {
  assertRole(session, ["ADMIN", "RECEPCION"]);

  const current = await prisma.client.findUnique({
    where: { id: clientId },
  });

  if (!current) {
    throw notFound("El cliente solicitado no existe.", "CLIENT_NOT_FOUND");
  }

  const data: {
    fullName?: string;
    phone?: string;
    email?: string;
    stage?: ClientStage;
    notes?: string | null;
  } = {};

  if (input.fullName !== undefined) {
    const fullName = input.fullName.trim();
    if (fullName.length < 2) {
      throw badRequest("El nombre completo debe tener al menos 2 caracteres.");
    }
    data.fullName = fullName;
  }

  if (input.phone !== undefined) {
    const phone = normalizePhone(input.phone);
    if (phone.length < 6) {
      throw badRequest("El teléfono ingresado no es válido.");
    }
    data.phone = phone;
  }

  if (input.email !== undefined) {
    const email = normalizeEmail(input.email);
    if (!email.includes("@")) {
      throw badRequest("El correo electrónico ingresado no es válido.");
    }
    data.email = email;
  }

  if (input.stage !== undefined) {
    if (!isClientStage(input.stage)) {
      throw badRequest("La etapa CRM seleccionada no es válida.");
    }
    data.stage = input.stage;
  }

  if (input.notes !== undefined) {
    data.notes = input.notes ? input.notes.trim() : null;
  }

  try {
    return await prisma.client.update({
      where: { id: clientId },
      data,
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      const targets = getPrismaUniqueTargets(error);
      throw conflict(
        "Ya existe otro cliente con ese teléfono o correo electrónico.",
        "DUPLICATE_CLIENT",
        { fields: targets },
      );
    }
    throw error;
  }
}