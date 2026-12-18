import type { components } from "../admin.generated";
import { api, type Bilingual } from "./client";

export type OrderStatus = "placed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded";

export interface DashboardSummary {
  salesByChannel: Record<string, number>;
  ordersByStatus: Record<string, number>;
  salesToday: number;
  ordersToday: number;
  awaitingAction: number;
  lowStockCount: number;
  pendingReviews: number;
  salesSeries: { date: string; sales: number }[];
  topProducts: { id: string; name: Bilingual; unitsSold: number }[];
  lowStock: { id: string; name: Bilingual; onHand: number }[];
  latestOrders: { orderNumber: string; placedAt: string; total: number; status: OrderStatus }[];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return (await api.get<DashboardSummary & components["schemas"]["DashboardSummary"]>("/dashboard/summary")).data;
}
