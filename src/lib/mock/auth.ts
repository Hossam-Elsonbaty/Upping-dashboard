import { createHash, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { rolePermissions, type Role } from "@/lib/permissions";
import type { LoginInput, PasswordInput } from "@/lib/api/auth";
import type { StaffRecord, StaffInput } from "@/lib/api/staff";

const accounts: Record<string, { role: Role; name: string }> = {
  "owner@upping.test": { role: "Owner", name: "Nour Ahmed" },
  "admin@upping.test": { role: "Admin", name: "Mariam Ali" },
  "sales@upping.test": { role: "SalesManager", name: "Salma Hassan" },
  "editor@upping.test": { role: "ContentEditor", name: "Farah Omar" },
  "warehouse@upping.test": { role: "Warehouse", name: "Omar Adel" },
};

export const sessionSeconds = 8 * 60 * 60;
export function newIdentity() {
  const staff: StaffRecord[] = Object.entries(accounts).map(([email, info], i) => ({
    ...info,
    email,
    id: "staff-" + (i + 1),
    active: true,
  }));
  return {
    staff,
    resets: {} as Record<string, { expires: number; remaining: number }>,
    sessions: {} as Record<string, { email: string; expiresAt: number }>,
    passwords: {} as Record<string, { salt: string; hash: string }>,
  };
}
type Identity = ReturnType<typeof newIdentity>;
import { AsyncLocalStorage } from "node:async_hooks";
export const identityContext = new AsyncLocalStorage<{ identity: Identity; commit: () => Promise<void> }>();
const memory = globalThis as typeof globalThis & { uppingLocalIdentity?: Identity };
function state() {
  return identityContext.getStore()?.identity ?? (memory.uppingLocalIdentity ??= newIdentity());
}
export function staffDirectory() {
  return state().staff;
}
function setPassword(email: string, password: string) {
  const salt = randomUUID();
  state().passwords[email] = { salt, hash: scryptSync(password, salt, 32).toString("hex") };
}
function matches(email: string, password: unknown) {
  if (typeof password !== "string") return false;
  const stored = state().passwords[email];
  return stored
    ? timingSafeEqual(scryptSync(password, stored.salt, 32), Buffer.from(stored.hash, "hex"))
    : password === "Upping123!";
}
export function addStaff(input: StaffInput) {
  const record = { ...input, id: randomUUID(), active: true };
  staffDirectory().push(record);
  setPassword(record.email, randomUUID());
  queueReset(record.email);
  return record;
}
export function revokeSessions(email: string) {
  const sessions = state().sessions;
  for (const [key, session] of Object.entries(sessions)) if (session.email === email) delete sessions[key];
}
export function queueReset(email: string) {
  (state().resets ??= {})[email] = { expires: Date.now() + 300000, remaining: 5 };
  revokeSessions(email);
}
export function finishReset(email: string, code: string, password: string) {
  const reset = state().resets?.[email];
  if (!reset || reset.expires < Date.now() || reset.remaining-- <= 0 || code !== "123456"
    || typeof password !== "string" || password.length < 8 || !staffDirectory().some(s => s.active && s.email === email)) return false;
  delete state().resets[email];
  resetPassword(email, password);
  return true;
}
export function resetPassword(email: string, password: string) {
  setPassword(email, password);
  revokeSessions(email);
}
function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function user(record: StaffRecord) {
  return {
    id: record.email,
    email: record.email,
    name: record.name,
    role: record.role,
    permissions: rolePermissions[record.role],
  };
}
export function updateProfile(email: string, name: unknown, phone: unknown) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 150) return null;
  if (phone != null && (typeof phone !== "string" || phone.length > 40)) return null;
  let normalized = typeof phone === "string" ? phone.trim() : "";
  if (normalized) {
    normalized = normalized.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) - (digit <= "٩" ? 0x660 : 0x6f0)));
    if (!/^[\d+ ()-]+$/.test(normalized)) return null;
    normalized = normalized.replace(/\D/g, "").replace(/^00/, "");
    if (/^01\d{9}$/.test(normalized)) normalized = "20" + normalized.slice(1);
    if (!/^[1-9]\d{7,14}$/.test(normalized)) return null;
    normalized = "+" + normalized;
  }
  const record = staffDirectory().find(s => s.email === email && s.active);
  if (!record) return null;
  record.name = name.trim();
  record.phone = normalized || null;
  return { name: record.name, email: record.email, phone: record.phone };
}
export function startSession(input: Partial<LoginInput>) {
  const email = typeof input.email === "string" ? input.email.toLowerCase().trim() : "";
  const record = staffDirectory().find((s) => s.active && s.email === email);
  if (!record || !matches(email, input.password)) return null;
  const sessions = state().sessions,
    now = Date.now();
  for (const [key, s] of Object.entries(sessions)) if (s.expiresAt <= now) delete sessions[key];
  const token = randomUUID();
  sessions[digest(token)] = { email, expiresAt: now + sessionSeconds * 1000 };
  return { token, user: user(record) };
}
export function getSession(token: string | undefined) {
  const session = token && state().sessions[digest(token)];
  if (!session || session.expiresAt <= Date.now()) return null;
  const record = staffDirectory().find((s) => s.active && s.email === session.email);
  return record ? user(record) : null;
}
export function endSession(token: string | undefined) {
  if (token) delete state().sessions[digest(token)];
}
export function updatePassword(email: string, input: Partial<PasswordInput>): Record<string, string> | null {
  if (!matches(email, input.currentPassword)) return { currentPassword: "INVALID" };
  if (typeof input.newPassword !== "string" || input.newPassword.length < 8)
    return { newPassword: "TOO_SHORT" };
  setPassword(email, input.newPassword);
  return null;
}
