import bcrypt from "bcryptjs";
import {
  badRequest,
  conflict,
  isPrismaUniqueError,
  notFound,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRole } from "@/modules/auth/session";
import type { SessionUser } from "@/modules/auth/types";
import { isValidTimeHHmm, roundMoney } from "@/modules/operations/catalog";

export const SERVICE_CATEGORIES = ["CORTE", "BARBA", "COMBO", "RITUAL"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const STAFF_ROLES = ["ADMIN", "RECEPCION", "BARBERO"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

const MAX_LOGO_DATA_URL_LENGTH = 600_000; // ~450 KB de imagen codificada en base64
const DATA_URL_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i;

export interface UpdateShopSettingsInput {
  shopName?: string;
  tagline?: string;
  logoDataUrl?: string | null;
  address?: string;
  phone?: string;
  openHour?: string;
  closeHour?: string;
  defaultCommissionRate?: number;
}

export interface CreateServiceInput {
  code?: string;
  name: string;
  description: string;
  durationMin: number;
  basePrice: number;
  category?: ServiceCategory;
  sortOrder?: number;
}

export interface UpdateServiceInput {
  name?: string;
  description?: string;
  durationMin?: number;
  basePrice?: number;
  category?: ServiceCategory;
  active?: boolean;
  sortOrder?: number;
}

export interface CreateStaffInput {
  name: string;
  email: string;
  password: string;
  role: StaffRole;
  specialty?: string | null;
  commissionRate?: number;
}

export interface UpdateStaffInput {
  name?: string;
  role?: StaffRole;
  specialty?: string | null;
  commissionRate?: number;
  active?: boolean;
  newPassword?: string;
}

function isServiceCategory(value: unknown): value is ServiceCategory {
  return (
    typeof value === "string" &&
    (SERVICE_CATEGORIES as readonly string[]).includes(value)
  );
}

function isStaffRole(value: unknown): value is StaffRole {
  return (
    typeof value === "string" &&
    (STAFF_ROLES as readonly string[]).includes(value)
  );
}

function normalizeServiceCode(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36);
}

// ---------------------------------------------------------------------------
// 1. IDENTIDAD Y CONFIGURACIÓN DE LA BARBERÍA (ShopSettings)
// ---------------------------------------------------------------------------

export async function getShopSettings() {
  return prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      shopName: "Navaja & Co.",
      tagline: "Atelier de Barbería Contemporánea",
      logoDataUrl: null,
      address: "Av. Larco 450, Miraflores",
      phone: "+51 987 654 321",
      openHour: "09:00",
      closeHour: "20:00",
      defaultCommissionRate: 0.4,
    },
  });
}

export async function updateShopSettings(
  session: SessionUser,
  input: UpdateShopSettingsInput,
) {
  assertRole(session, ["ADMIN"]);

  const data: {
    shopName?: string;
    tagline?: string;
    logoDataUrl?: string | null;
    address?: string;
    phone?: string;
    openHour?: string;
    closeHour?: string;
    defaultCommissionRate?: number;
  } = {};

  if (input.shopName !== undefined) {
    const clean = input.shopName.trim();
    if (clean.length < 2 || clean.length > 80) {
      throw badRequest(
        "El nombre de la barbería debe tener entre 2 y 80 caracteres.",
        "INVALID_SHOP_NAME",
      );
    }
    data.shopName = clean;
  }

  if (input.tagline !== undefined) {
    const clean = input.tagline.trim();
    if (clean.length < 2 || clean.length > 120) {
      throw badRequest(
        "El lema comercial debe tener entre 2 y 120 caracteres.",
        "INVALID_TAGLINE",
      );
    }
    data.tagline = clean;
  }

  if (input.logoDataUrl !== undefined) {
    if (input.logoDataUrl === null || input.logoDataUrl.trim() === "") {
      data.logoDataUrl = null;
    } else {
      const cleanLogo = input.logoDataUrl.trim();
      if (cleanLogo.length > MAX_LOGO_DATA_URL_LENGTH) {
        throw badRequest(
          "El logo supera el tamaño máximo permitido (450 KB). Usa una imagen más ligera.",
          "LOGO_TOO_LARGE",
        );
      }
      if (!DATA_URL_IMAGE_REGEX.test(cleanLogo)) {
        throw badRequest(
          "Formato de logo no válido. Usa PNG, JPG, WEBP o SVG.",
          "INVALID_LOGO_FORMAT",
        );
      }
      data.logoDataUrl = cleanLogo;
    }
  }

  if (input.address !== undefined) {
    const clean = input.address.trim();
    if (clean.length < 4 || clean.length > 160) {
      throw badRequest("La dirección debe tener entre 4 y 160 caracteres.");
    }
    data.address = clean;
  }

  if (input.phone !== undefined) {
    const clean = input.phone.trim();
    if (clean.length < 6 || clean.length > 30) {
      throw badRequest("El teléfono de contacto no es válido.");
    }
    data.phone = clean;
  }

  if (input.openHour !== undefined) {
    if (!isValidTimeHHmm(input.openHour)) {
      throw badRequest("La hora de apertura debe tener formato HH:mm.");
    }
    data.openHour = input.openHour;
  }

  if (input.closeHour !== undefined) {
    if (!isValidTimeHHmm(input.closeHour)) {
      throw badRequest("La hora de cierre debe tener formato HH:mm.");
    }
    data.closeHour = input.closeHour;
  }

  if (input.defaultCommissionRate !== undefined) {
    const rate = input.defaultCommissionRate;
    if (typeof rate !== "number" || Number.isNaN(rate) || rate < 0.05 || rate > 0.85) {
      throw badRequest(
        "La comisión base debe estar entre 5% (0.05) y 85% (0.85).",
        "INVALID_COMMISSION_RATE",
      );
    }
    data.defaultCommissionRate = Number(rate.toFixed(2));
  }

  await getShopSettings();

  return prisma.shopSettings.update({
    where: { id: "default" },
    data,
  });
}

// ---------------------------------------------------------------------------
// 2. CATÁLOGO DINÁMICO DE SERVICIOS (Service)
// ---------------------------------------------------------------------------

export async function listActiveServices() {
  return prisma.service.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listAllServicesForAdmin(session: SessionUser) {
  assertRole(session, ["ADMIN"]);
  return prisma.service.findMany({
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function createService(
  session: SessionUser,
  input: CreateServiceInput,
) {
  assertRole(session, ["ADMIN"]);

  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 3 || name.length > 90) {
    throw badRequest("El nombre del servicio debe tener entre 3 y 90 caracteres.");
  }
  if (description.length < 5 || description.length > 220) {
    throw badRequest("La descripción debe tener entre 5 y 220 caracteres.");
  }

  const durationMin = Math.round(input.durationMin);
  if (Number.isNaN(durationMin) || durationMin < 15 || durationMin > 240) {
    throw badRequest("La duración debe estar entre 15 y 240 minutos.");
  }

  const basePrice = roundMoney(input.basePrice);
  if (Number.isNaN(basePrice) || basePrice <= 0 || basePrice > 5000) {
    throw badRequest("El precio base debe ser mayor a 0.");
  }

  const category: ServiceCategory = input.category ?? "CORTE";
  if (!isServiceCategory(category)) {
    throw badRequest("La categoría del servicio no es válida.");
  }

  const code = normalizeServiceCode(input.code?.trim() || name);
  if (code.length < 3) {
    throw badRequest("El código del servicio debe tener al menos 3 caracteres.");
  }

  const sortOrder =
    input.sortOrder !== undefined && !Number.isNaN(input.sortOrder)
      ? Math.max(0, Math.round(input.sortOrder))
      : 10;

  try {
    return await prisma.service.create({
      data: {
        code,
        name,
        description,
        durationMin,
        basePrice,
        category,
        active: true,
        sortOrder,
      },
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      throw conflict(
        `Ya existe un servicio registrado con el código "${code}".`,
        "DUPLICATE_SERVICE_CODE",
      );
    }
    throw error;
  }
}

export async function updateService(
  session: SessionUser,
  serviceId: string,
  input: UpdateServiceInput,
) {
  assertRole(session, ["ADMIN"]);

  const existing = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!existing) {
    throw notFound("El servicio solicitado no existe.", "SERVICE_NOT_FOUND");
  }

  const data: {
    name?: string;
    description?: string;
    durationMin?: number;
    basePrice?: number;
    category?: ServiceCategory;
    active?: boolean;
    sortOrder?: number;
  } = {};

  if (input.name !== undefined) {
    const clean = input.name.trim();
    if (clean.length < 3 || clean.length > 90) {
      throw badRequest("El nombre del servicio debe tener entre 3 y 90 caracteres.");
    }
    data.name = clean;
  }

  if (input.description !== undefined) {
    const clean = input.description.trim();
    if (clean.length < 5 || clean.length > 220) {
      throw badRequest("La descripción debe tener entre 5 y 220 caracteres.");
    }
    data.description = clean;
  }

  if (input.durationMin !== undefined) {
    const durationMin = Math.round(input.durationMin);
    if (Number.isNaN(durationMin) || durationMin < 15 || durationMin > 240) {
      throw badRequest("La duración debe estar entre 15 y 240 minutos.");
    }
    data.durationMin = durationMin;
  }

  if (input.basePrice !== undefined) {
    const basePrice = roundMoney(input.basePrice);
    if (Number.isNaN(basePrice) || basePrice <= 0 || basePrice > 5000) {
      throw badRequest("El precio base debe ser mayor a 0.");
    }
    data.basePrice = basePrice;
  }

  if (input.category !== undefined) {
    if (!isServiceCategory(input.category)) {
      throw badRequest("La categoría del servicio no es válida.");
    }
    data.category = input.category;
  }

  if (input.active !== undefined) {
    data.active = Boolean(input.active);
  }

  if (input.sortOrder !== undefined && !Number.isNaN(input.sortOrder)) {
    data.sortOrder = Math.max(0, Math.round(input.sortOrder));
  }

  return prisma.service.update({
    where: { id: serviceId },
    data,
  });
}

// ---------------------------------------------------------------------------
// 3. GESTIÓN DE PERSONAL: BARBEROS, RECEPCIÓN Y ADMIN (User)
// ---------------------------------------------------------------------------

export async function listStaff(session: SessionUser) {
  assertRole(session, ["ADMIN"]);

  return prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "RECEPCION", "BARBERO"] },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      specialty: true,
      commissionRate: true,
      createdAt: true,
      assignedChairs: {
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      },
      _count: {
        select: { barberAppointments: true },
      },
    },
    orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
  });
}

export async function createStaffMember(
  session: SessionUser,
  input: CreateStaffInput,
) {
  assertRole(session, ["ADMIN"]);

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 3 || name.length > 80) {
    throw badRequest("El nombre debe tener entre 3 y 80 caracteres.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest("El correo electrónico no tiene un formato válido.");
  }
  if (!input.password || input.password.length < 6) {
    throw badRequest("La contraseña inicial debe tener al menos 6 caracteres.");
  }
  if (!isStaffRole(input.role)) {
    throw badRequest("El rol de personal debe ser ADMIN, RECEPCION o BARBERO.");
  }

  const settings = await getShopSettings();
  const commissionRate =
    input.commissionRate !== undefined
      ? input.commissionRate
      : settings.defaultCommissionRate;

  if (
    typeof commissionRate !== "number" ||
    Number.isNaN(commissionRate) ||
    commissionRate < 0.05 ||
    commissionRate > 0.85
  ) {
    throw badRequest(
      "El porcentaje de comisión debe estar entre 5% (0.05) y 85% (0.85).",
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  try {
    return await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: input.role,
        active: true,
        specialty: input.specialty?.trim() || null,
        commissionRate: Number(commissionRate.toFixed(2)),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        specialty: true,
        commissionRate: true,
        createdAt: true,
      },
    });
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      throw conflict(
        `Ya existe una cuenta registrada con el correo "${email}".`,
        "DUPLICATE_USER_EMAIL",
      );
    }
    throw error;
  }
}

export async function updateStaffMember(
  session: SessionUser,
  userId: string,
  input: UpdateStaffInput,
) {
  assertRole(session, ["ADMIN"]);

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.role === "CLIENTE") {
    throw notFound("El miembro del equipo solicitado no existe.", "STAFF_NOT_FOUND");
  }

  if (target.id === session.userId) {
    if (input.active === false) {
      throw badRequest(
        "No puedes desactivar tu propia cuenta de administrador.",
        "SELF_DEACTIVATE_FORBIDDEN",
      );
    }
    if (input.role !== undefined && input.role !== "ADMIN") {
      throw badRequest(
        "No puedes degradar tu propio rol de administrador.",
        "SELF_DEMOTE_FORBIDDEN",
      );
    }
  }

  const data: {
    name?: string;
    role?: StaffRole;
    specialty?: string | null;
    commissionRate?: number;
    active?: boolean;
    passwordHash?: string;
  } = {};

  if (input.name !== undefined) {
    const clean = input.name.trim();
    if (clean.length < 3 || clean.length > 80) {
      throw badRequest("El nombre debe tener entre 3 y 80 caracteres.");
    }
    data.name = clean;
  }

  if (input.role !== undefined) {
    if (!isStaffRole(input.role)) {
      throw badRequest("El rol debe ser ADMIN, RECEPCION o BARBERO.");
    }
    data.role = input.role;
  }

  if (input.specialty !== undefined) {
    data.specialty = input.specialty ? input.specialty.trim() : null;
  }

  if (input.commissionRate !== undefined) {
    const rate = input.commissionRate;
    if (typeof rate !== "number" || Number.isNaN(rate) || rate < 0.05 || rate > 0.85) {
      throw badRequest(
        "El porcentaje de comisión debe estar entre 5% (0.05) y 85% (0.85).",
      );
    }
    data.commissionRate = Number(rate.toFixed(2));
  }

  if (input.active !== undefined) {
    data.active = Boolean(input.active);
  }

  if (input.newPassword !== undefined && input.newPassword.trim() !== "") {
    if (input.newPassword.length < 6) {
      throw badRequest("La nueva contraseña debe tener al menos 6 caracteres.");
    }
    data.passwordHash = await bcrypt.hash(input.newPassword, 10);
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      specialty: true,
      commissionRate: true,
      createdAt: true,
    },
  });
}