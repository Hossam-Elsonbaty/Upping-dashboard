import { api } from "./client";
import type { StaffUser } from "@/lib/permissions";

export interface LoginInput { email: string; password: string }
export interface PasswordInput { currentPassword: string; newPassword: string }

export async function login(input: LoginInput): Promise<void> {
  await api.post("/auth/login", input);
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
