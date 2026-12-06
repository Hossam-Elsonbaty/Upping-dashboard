import { randomUUID } from "node:crypto";
import { rolePermissions, type Role, type StaffUser } from "@/lib/permissions";
import type { LoginInput, PasswordInput } from "@/lib/api/auth";

const accounts: Record<string, { role: Role; name: string }> = {
  "owner@upping.test": { role: "Owner", name: "Nour Ahmed" },
  "admin@upping.test": { role: "Admin", name: "Mariam Ali" },
  "sales@upping.test": { role: "SalesManager", name: "Salma Hassan" },
  "editor@upping.test": { role: "ContentEditor", name: "Farah Omar" },
  "warehouse@upping.test": { role: "Warehouse", name: "Omar Adel" },
};

export const sessionSeconds = 8 * 60 * 60;
type Session = { user: StaffUser; expiresAt: number };
const memory = globalThis as typeof globalThis & {
  uppingMockAuth?: { sessions: Map<string, Session>; passwords: Map<string, string> };
};
const { sessions, passwords } = memory.uppingMockAuth ??= { sessions: new Map(), passwords: new Map() };

export function startSession(input: Partial<LoginInput>) {
  const email = typeof input.email === "string" ? input.email.toLowerCase().trim() : "";
  if (!Object.hasOwn(accounts, email) || input.password !== (passwords.get(email) ?? "Upping123!")) return null;
  const { name, role } = accounts[email];
  const token = randomUUID();
  const user = { id: email, email, name, role, permissions: rolePermissions[role] };
  sessions.set(token, { user, expiresAt: Date.now() + sessionSeconds * 1000 });
  return { token, user };
}

export function getSession(token: string | undefined) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session.user;
}

export function endSession(token: string | undefined) {
  if (token) sessions.delete(token);
}

export function updatePassword(email: string, input: Partial<PasswordInput>): Record<string, string> | null {
  if (input.currentPassword !== (passwords.get(email) ?? "Upping123!")) return { currentPassword: "INVALID" };
  if (typeof input.newPassword !== "string" || input.newPassword.length < 8) return { newPassword: "TOO_SHORT" };
  passwords.set(email, input.newPassword);
  return null;
}
