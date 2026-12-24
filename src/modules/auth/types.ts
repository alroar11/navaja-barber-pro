export const USER_ROLES = [
  "ADMIN",
  "RECEPCION",
  "BARBERO",
  "CLIENTE",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface SessionUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  clientId: string | null;
}

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}