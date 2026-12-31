import type { components } from "../admin.generated";
import { api, type Page } from "./client";
import type { Order, OrderRow, Filters, StatusChange } from "./sales-types";
import type { OrderStatus } from "./dashboard";
export async function listOrders(params: Filters) {
  return (await api.get<Page<OrderRow> & { counts: Record<OrderStatus, number> }>("/orders", { params }))
    .data;
}
export async function getOrder(id: string) {
  return (await api.get<Order>("/orders/" + id)).data;
}
export async function getInvoice(id: string) {
  return (await api.get<components["schemas"]["Invoice"] & { order: Order; store: { printLogoUrl?: string | null } }>("/orders/" + encodeURIComponent(id) + "/invoice")).data;
}
export async function getNewOrderCount() {
  return (await api.get<{ count: number }>("/orders/new-count")).data.count;
}
export async function changeOrderStatus(id: string, input: StatusChange) {
  return (await api.post<Order>("/orders/" + id + "/status", { restock: false, ...input } satisfies components["schemas"]["TransitionInput"])).data;
}
export async function saveOrderNote(id: string, note: string) {
  return (await api.patch<Order>("/orders/" + id + "/note", { note })).data;
}
export async function collectOrderPayment(id: string) {
  return (await api.post<Order>("/orders/" + id + "/collect", {})).data;
}
export async function exportOrders(params: Filters) {
  return (await api.get<Blob>("/orders/export", { params, responseType: "blob" })).data;
}
