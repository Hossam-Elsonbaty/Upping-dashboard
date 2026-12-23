import type { components } from "../admin.generated";
import { api } from "./client";
import type { StaffUser } from "@/lib/permissions";

export type LoginInput = components["schemas"]["LoginInput"] & { turnstile?: string }
export interface PasswordInput { currentPassword: string; newPassword: string }
export interface StaffProfile { name: string; email: string; phone: string | null }
export interface StaffProfileInput { name: string; phone: string | null }

export async function getStaffProfile() {
  return (await api.get<StaffProfile>("/auth/profile")).data;
}

export async function updateStaffProfile(input: StaffProfileInput) {
  return (await api.patch<StaffProfile>("/auth/profile", input)).data;
}

export async function login({ turnstile, ...input }: LoginInput): Promise<StaffUser> {
  return (await api.post<StaffUser>("/auth/login", input, { headers: turnstile ? { "X-Turnstile-Token": turnstile } : {} })).data;
}

export async function getMe(signal?: AbortSignal): Promise<StaffUser> {
  return (await api.get<StaffUser>("/auth/me", { signal })).data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout", {});
}

export async function changePassword(input: PasswordInput): Promise<void> {
  await api.post("/auth/change-password", input);
}

export async function completeStaffReset(input: components["schemas"]["CompleteStaffReset"]) {
  await api.post("/auth/reset-password", input);
}
