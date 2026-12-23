import type { components } from "../admin.generated";
import { api, type Page } from "./client";
import type { Role, Permission } from "../permissions";
export interface StaffRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  phone?: string | null;
}
export type StaffInput = Omit<components["schemas"]["StaffInput"], "role"> & { role: Role };
export async function listStaff(params: { page: number; limit: number; q?: string }) {
  return (await api.get<Page<StaffRecord>>("/staff", { params })).data;
}
export async function createStaff(input: StaffInput) {
  return (await api.post<StaffRecord>("/staff", { name: input.name, email: input.email, role: input.role } satisfies components["schemas"]["StaffInput"])).data;
}
export async function changeStaffRole(id: string, role: Role) {
  return (await api.patch<StaffRecord>("/staff/" + id + "/role", { role })).data;
}
export async function deactivateStaff(id: string) {
  return (await api.post<StaffRecord>("/staff/" + id + "/deactivate", {})).data;
}
export async function resetStaffPassword(id: string) {
  await api.post("/staff/" + id + "/reset-password");
}
export async function reactivateStaff(id: string) {
  return (await api.post<StaffRecord>("/staff/" + id + "/reactivate", {})).data;
}
export async function getPermissionMatrix() {
  return (await api.get<Record<Role, Permission[]>>("/staff/permissions")).data;
}


