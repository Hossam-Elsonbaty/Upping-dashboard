import { api } from "./client";
import type { StaffUser } from "@/lib/permissions";

export interface LoginInput { email: string; password: string }
export interface PasswordInput { currentPassword: string; newPassword: string }

export async function login(input: LoginInput): Promise<StaffUser> {
  return (await api.post<StaffUser>("/auth/login", input)).data;
}

export async function getMe(): Promise<StaffUser> {
  return (await api.get<StaffUser>("/auth/me")).data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout", {});
}

export async function changePassword(input: PasswordInput): Promise<void> {
  await api.post("/auth/change-password", input);
}
