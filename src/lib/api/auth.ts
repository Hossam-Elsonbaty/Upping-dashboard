import type { components } from "../admin.generated";
import { api } from "./client";
import type { StaffUser } from "@/lib/permissions";

export type LoginInput = components["schemas"]["LoginInput"] & { turnstile?: string }
export interface PasswordInput { currentPassword: string; newPassword: string }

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
