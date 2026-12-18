import type { DashboardSummary } from "@/lib/api/dashboard";
import { statuses } from "../sales";
import { sales } from "./sales-store";
import type { StaffUser } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";
import { db, productRow } from "./catalog-store";

export function mockDashboard(user: StaffUser): DashboardSummary {
  const now = Date.now();
  const canSeeOrders = hasPermission(user, ["orders.manage", "orders.ship"]);
  const canSeeSales = hasPermission(user, ["orders.manage"]);
  const canSeeStock = hasPermission(user, ["catalog.write", "inventory.adjust"]);
  const lowStock = canSeeStock
    ? db.products
        .map(productRow)
        .filter((p) => p.status === "active" && p.stockStatus === "low")
        .map(({ id, name, onHand }) => ({ id, name, onHand }))
        .sort((a, b) => a.onHand - b.onHand)
    : [];
  const orders = sales.orders;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });
  const today = orders.filter((order) => day.format(new Date(order.placedAt)) === day.format(now));

  const todayKey = day.format(now);
  const anchor = Date.parse(todayKey + "T12:00:00Z");
  const series = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(anchor - (13 - i) * 86400000).toISOString();
    const sum = orders
      .filter(
        (o) =>
          day.format(new Date(o.placedAt)) === day.format(new Date(date)) &&
          o.paymentStatus === "collected" &&
          o.status !== "cancelled",
      )
      .reduce((n, o) => n + Math.round(o.total * 100), 0);
    return { date, sales: sum / 100 };
  });
  const units = new Map<string, DashboardSummary["topProducts"][number]>();
  for (const o of orders.filter((o) => o.status === "delivered"))
    for (const item of o.items) {
      const previous = units.get(item.productId);
      units.set(item.productId, {
        id: item.productId,
        name: item.name,
        unitsSold: (previous?.unitsSold ?? 0) + item.quantity,
      });
    }
  const topProducts = [...units.values()]
    .sort((a, b) => b.unitsSold - a.unitsSold || a.id.localeCompare(b.id))
    .slice(0, 5);
  return {
    salesByChannel: canSeeSales ? Object.fromEntries(["online", "pos"].map(channel => [
      channel, today.filter(o => o.channel === channel && o.paymentStatus === "collected" && o.status !== "cancelled")
        .reduce((n,o) => n + Math.round(o.total * 100), 0) / 100,
    ])) : {},
    ordersByStatus: Object.fromEntries(statuses.map(status => [status, canSeeOrders ? orders.filter(o => o.status === status).length : 0])),
    salesToday: canSeeSales ? series[13].sales : 0,
    ordersToday: canSeeOrders ? today.length : 0,
    awaitingAction: canSeeOrders ? orders.filter((order) => order.status === "placed").length : 0,
    lowStockCount: lowStock.length,
    pendingReviews: hasPermission(user, ["reviews.manage"])
      ? sales.reviews.filter((review) => review.status === "pending").length
      : 0,
    salesSeries: canSeeSales ? series : [],
    topProducts: canSeeSales ? topProducts : [],
    lowStock: lowStock.slice(0, 5),
    latestOrders: canSeeOrders
      ? orders
          .slice(0, 8)
          .map(({ orderNumber, placedAt, total, status }) => ({ orderNumber, placedAt, total, status }))
      : [],
  };
}
