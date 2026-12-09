import { api, type Page } from "./client";
import type { Role, Permission } from "../permissions";
export interface StaffRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}
export interface StaffInput {
  name: string;
  email: string;
  role: Role;
  password: string;
}
export async function listStaff(params: { page: number; limit: number; q?: string }) {
  return (await api.get<Page<StaffRecord>>("/staff", { params })).data;
}
export async function createStaff(input: StaffInput) {
  return (await api.post<StaffRecord>("/staff", input)).data;
}
export async function changeStaffRole(id: string, role: Role) {
  return (await api.patch<StaffRecord>("/staff/" + id + "/role", { role })).data;
}
export async function deactivateStaff(id: string) {
  return (await api.post<StaffRecord>("/staff/" + id + "/deactivate", {})).data;
}
export async function resetStaffPassword(id: string, password: string) {
  await api.post("/staff/" + id + "/reset-password", { password });
}
export async function getPermissionMatrix() {
  return (await api.get<Record<Role, Permission[]>>("/staff/permissions")).data;
}
