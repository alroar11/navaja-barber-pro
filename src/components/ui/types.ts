import type { ServiceCategory, StaffRole } from "@/modules/admin/admin.service";
import type { SessionUser, UserRole } from "@/modules/auth/types";
import type { ClientStage } from "@/modules/crm/crm.service";
import type {
  AppointmentStatus,
  ChairStatus,
  PaymentMethod,
  ServiceDefinition,
} from "@/modules/operations/catalog";

export type {
  AppointmentStatus,
  ChairStatus,
  ClientStage,
  PaymentMethod,
  ServiceCategory,
  ServiceDefinition,
  SessionUser,
  StaffRole,
  UserRole,
};

export interface ShopSettingsDTO {
  id: string;
  shopName: string;
  tagline: string;
  logoDataUrl: string | null;
  address: string;
  phone: string;
  openHour: string;
  closeHour: string;
  defaultCommissionRate: number;
  updatedAt?: string;
}

export interface ServiceDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  durationMin: number;
  basePrice: number;
  category: ServiceCategory;
  active: boolean;
  sortOrder: number;
}

export interface StaffMemberDTO {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  specialty: string | null;
  commissionRate: number;
  createdAt: string;
  assignedChairs?: Array<{
    id: string;
    code: string;
    name: string;
  }>;
  _count?: {
    barberAppointments: number;
  };
}

export interface ChairDTO {
  id: string;
  code: string;
  name: string;
  zone: string;
  status: ChairStatus;
  barberId: string | null;
  barber: {
    id: string;
    name: string;
    email: string;
    specialty?: string | null;
  } | null;
}

export interface PaymentDTO {
  id: string;
  appointmentId: string;
  amount: number;
  method: PaymentMethod;
  voucherCode: string;
  status: "REGISTRADO" | "APROBADO" | "RECHAZADO";
  registeredById: string;
  approvedById: string | null;
  approvedAt: string | null;
  approvedBy?: {
    id: string;
    name: string;
  } | null;
}

export interface CommissionDTO {
  id: string;
  appointmentId: string;
  barberId: string;
  rate: number;
  amount: number;
  status: "BLOQUEADA" | "LIBERADA";
  releasedAt: string | null;
}

export interface AppointmentDTO {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  serviceCode: string;
  serviceName: string;
  durationMin: number;
  basePrice: number;
  discountPercent: number;
  netPrice: number;
  approvalRequired: boolean;
  status: AppointmentStatus;
  notes: string | null;
  clientId: string;
  barberId: string;
  chairId: string;
  client: {
    id: string;
    fullName: string;
    phone: string;
    email: string;
    stage?: string;
    notes?: string | null;
  };
  barber: {
    id: string;
    name: string;
    email?: string;
    specialty?: string | null;
  };
  chair: {
    id: string;
    code: string;
    name: string;
    zone?: string;
    status?: ChairStatus;
  };
  payment: PaymentDTO | null;
  commission: CommissionDTO | null;
}

export interface BoardMetricsDTO {
  totalAppointments: number;
  completedAppointments: number;
  pendingApprovalDiscounts: number;
  pendingVouchers: number;
  approvedRevenue: number;
  blockedCommissions: number;
  releasedCommissions: number;
}

export interface DailyBoardResponse {
  date: string;
  chairs: ChairDTO[];
  appointments: AppointmentDTO[];
  barbers: Array<{
    id: string;
    name: string;
    email: string;
    specialty?: string | null;
    commissionRate?: number;
  }>;
  clients: Array<{
    id: string;
    fullName: string;
    phone: string;
    email: string;
    stage: ClientStage;
  }>;
  services: readonly ServiceDTO[];
  settings?: ShopSettingsDTO;
  metrics: BoardMetricsDTO;
  queryTimeMs: number;
}

export interface CrmClientDTO {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  stage: ClientStage;
  notes: string | null;
  createdAt: string;
  _count?: {
    appointments: number;
  };
}

export interface PortalAppointmentDTO {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  serviceCode: string;
  serviceName: string;
  durationMin: number;
  basePrice: number;
  discountPercent: number;
  netPrice: number;
  status: AppointmentStatus;
  barber: { id: string; name: string; specialty?: string | null };
  chair: { id: string; code: string; name: string; zone: string };
  payment: {
    id: string;
    amount: number;
    method: PaymentMethod;
    voucherCode: string;
    status: "REGISTRADO" | "APROBADO" | "RECHAZADO";
    approvedAt: string | null;
  } | null;
}

export interface ClientPortalResponse {
  client: {
    id: string;
    fullName: string;
    phone: string;
    email: string;
    stage: ClientStage;
    notes: string | null;
  };
  appointments: PortalAppointmentDTO[];
  barbers: Array<{ id: string; name: string; specialty?: string | null }>;
  chairs: Array<{
    id: string;
    code: string;
    name: string;
    zone: string;
    status: ChairStatus;
    barberId: string | null;
  }>;
  services: readonly ServiceDTO[];
  settings?: ShopSettingsDTO;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

interface ErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export async function apiRequest<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = (data ?? {}) as ErrorPayload;
    const code = parsed.error?.code ?? `HTTP_${response.status}`;
    const message =
      parsed.error?.message ??
      `Error de servidor (${response.status}) al procesar la solicitud.`;
    throw new ApiClientError(response.status, code, message);
  }

  return data as T;
}

export function formatPEN(amount: number): string {
  return `S/ ${amount.toFixed(2)}`;
}

export function getTodayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Dirección · Admin",
  RECEPCION: "Recepción & Caja",
  BARBERO: "Maestro Barbero",
  CLIENTE: "Portal Cliente",
};

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  ADMIN: "Administrador",
  RECEPCION: "Recepción",
  BARBERO: "Barbero",
};

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  CORTE: "Corte",
  BARBA: "Barba",
  COMBO: "Combo",
  RITUAL: "Ritual",
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  CONFIRMADA: "Confirmada",
  EN_ATENCION: "En atención",
  COMPLETADA: "Completada",
  CANCELADA: "Cancelada",
};

export const CHAIR_STATUS_LABELS: Record<ChairStatus, string> = {
  DISPONIBLE: "Disponible",
  OCUPADO: "En atención",
  MANTENIMIENTO: "Mantenimiento",
};

export const TIME_SLOTS: readonly string[] = [
  "09:00",
  "09:45",
  "10:00",
  "10:45",
  "11:00",
  "11:45",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
] as const;

export interface BarberCommissionSummaryDTO {
  barberId: string;
  barberName: string;
  completedCount: number;
  releasedAmount: number;
  paidAmount: number;
  blockedAmount: number;
}

export interface DailyCashSnapshotDTO {
  totalCash: number;
  totalYape: number;
  totalPlin: number;
  totalCard: number;
  totalTransfer: number;
  totalRevenue: number;
  releasedCommissions: number;
  paidCommissions: number;
  blockedCommissions: number;
  netForShop: number;
  appointmentsCount: number;
  completedAppointmentsCount: number;
  approvedPaymentsCount: number;
  pendingVouchersCount: number;
  barberBreakdown: BarberCommissionSummaryDTO[];
}

export interface CashClosingRecordDTO {
  id: string;
  date: string;
  openingBalance: number;
  totalCash: number;
  totalYape: number;
  totalPlin: number;
  totalCard: number;
  totalTransfer: number;
  totalRevenue: number;
  expectedCash: number;
  countedCash: number;
  cashDifference: number;
  releasedCommissions: number;
  blockedCommissions: number;
  netForShop: number;
  appointmentsCount: number;
  approvedPaymentsCount: number;
  commissionsSettled: boolean;
  notes: string | null;
  closedAt: string;
  closedBy: {
    id: string;
    name: string;
    role: string;
  };
}

export interface DailyCashSummaryResponse {
  date: string;
  snapshot: DailyCashSnapshotDTO;
  closing: CashClosingRecordDTO | null;
  history: CashClosingRecordDTO[];
}