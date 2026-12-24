export interface ServiceDefinition {
  code: string;
  name: string;
  durationMin: number;
  basePrice: number;
  description: string;
}

export const SERVICE_CATALOG: readonly ServiceDefinition[] = [
  {
    code: "CORTE_CLASICO",
    name: "Corte Clásico Editorial",
    durationMin: 45,
    basePrice: 50,
    description: "Tijera, máquina de precisión, lavado tibio y peinado artesanal.",
  },
  {
    code: "BARBA_RITUAL",
    name: "Ritual de Barba & Toalla Caliente",
    durationMin: 30,
    basePrice: 40,
    description: "Perfilado a navaja libre, vapor aromático y aceite de cedro.",
  },
  {
    code: "COMBO_NAVAJA",
    name: "Combo Navaja & Co. (Corte + Barba)",
    durationMin: 45,
    basePrice: 80,
    description: "Experiencia completa de corte editorial más ritual de barba.",
  },
  {
    code: "AFEITADO_TRADICIONAL",
    name: "Afeitado Tradicional de Maestro",
    durationMin: 30,
    basePrice: 45,
    description: "Espuma batida en brocha de tejón, doble pasada y bálsamo frío.",
  },
] as const;

export const APPOINTMENT_STATUSES = [
  "CONFIRMADA",
  "EN_ATENCION",
  "COMPLETADA",
  "CANCELADA",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const CHAIR_STATUSES = [
  "DISPONIBLE",
  "OCUPADO",
  "MANTENIMIENTO",
] as const;
export type ChairStatus = (typeof CHAIR_STATUSES)[number];

export const PAYMENT_METHODS = [
  "YAPE",
  "PLIN",
  "TRANSFERENCIA",
  "TARJETA",
  "EFECTIVO",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const COMMISSION_RATE = 0.4;
export const MAX_AUTO_DISCOUNT_PERCENT = 15;

export function findServiceByCode(code: string): ServiceDefinition | undefined {
  return SERVICE_CATALOG.find((item) => item.code === code);
}

export function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return (
    typeof value === "string" &&
    (APPOINTMENT_STATUSES as readonly string[]).includes(value)
  );
}

export function isChairStatus(value: unknown): value is ChairStatus {
  return (
    typeof value === "string" &&
    (CHAIR_STATUSES as readonly string[]).includes(value)
  );
}

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    typeof value === "string" &&
    (PAYMENT_METHODS as readonly string[]).includes(value)
  );
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isValidTimeHHmm(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function addMinutesToTime(startTime: string, minutesToAdd: number): string {
  const [hoursStr, minutesStr] = startTime.split(":");
  const totalMinutes = Number(hoursStr) * 60 + Number(minutesStr) + minutesToAdd;
  const endHours = Math.floor(totalMinutes / 60) % 24;
  const endMinutes = totalMinutes % 60;
  return `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`;
}