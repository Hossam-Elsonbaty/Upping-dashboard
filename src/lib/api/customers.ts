import { api, type Page } from "./client";
import type { Customer, Order, Filters } from "./sales-types";
export async function listCustomers(params: Filters) {
  return (await api.get<Page<Customer>>("/customers", { params })).data;
}
export async function getCustomer(id: string) {
  return (
    await api.get<Customer & { orders: Pick<Order, "orderNumber" | "status" | "total">[] }>(
      "/customers/" + id,
    )
  ).data;
}
export async function exportCustomers(params: Filters) {
  return (await api.get<Blob>("/customers/export", { params, responseType: "blob" })).data;
}
