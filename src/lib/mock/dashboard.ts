import type { DashboardSummary, OrderStatus } from "@/lib/api/dashboard";
import type { StaffUser } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";
import { db } from "./catalog-store";

const statuses: OrderStatus[] = ["placed", "shipped", "out_for_delivery", "delivered", "cancelled", "refunded"];
const topProducts = [
  { id: "1", name: { en: "Velvet Lip Tint", ar: "صبغة شفاه مخملية" }, unitsSold: 124 },
  { id: "2", name: { en: "Glow Cream Blush", ar: "أحمر خدود كريمي مضيء" }, unitsSold: 98 },
  { id: "4", name: { en: "Cloud Skin Serum", ar: "سيروم بشرة سحابية" }, unitsSold: 86 },
  { id: "9", name: { en: "Berry Lip Oil", ar: "زيت شفاه بالتوت" }, unitsSold: 71 },
  { id: "5", name: { en: "Linen Eye Palette", ar: "باليت ظلال عيون لينن" }, unitsSold: 57 },
];
const series = [7450, 9020, 8410, 12510, 11320, 14620, 10800, 13490, 11990, 16770, 14910, 18350, 16500, 18740];

export function mockDashboard(user: StaffUser): DashboardSummary {
  const now = Date.now();
  const canSeeOrders = hasPermission(user, ["orders.manage", "orders.ship"]);
  const canSeeSales = hasPermission(user, ["orders.manage"]);
  const canSeeStock = hasPermission(user, ["catalog.write", "inventory.adjust"]);
  const lowStock = canSeeStock ? db.products.flatMap((product) => {
    if (!product.isActive || product.archivedAt) return [];
    const levels = product.variants.filter((variant) => variant.isActive && variant.onHand <= variant.reorderLevel);
    return levels.length ? [{ id: product.id, name: product.name, onHand: Math.min(...levels.map((variant) => variant.onHand)) }] : [];
  }).sort((a, b) => a.onHand - b.onHand) : [];
  const orders = Array.from({ length: 40 }, (_, index) => ({
    orderNumber: "UP-" + (48219 - index),
    placedAt: new Date(now - index * 45 * 60000).toISOString(),
    total: [740, 1260, 510, 1980, 1320, 890][index % 6],
    status: statuses[index % statuses.length],
  }));

  return {
    salesToday: canSeeSales ? series[13] : 0,
    ordersToday: canSeeOrders ? 24 : 0,
    awaitingAction: canSeeOrders ? 7 : 0,
    lowStockCount: lowStock.length,
    pendingReviews: hasPermission(user, ["reviews.manage"]) ? 12 : 0,
    salesSeries: canSeeSales ? series.map((sales, index) => ({
      date: new Date(now - (13 - index) * 86400000).toISOString(),
      sales,
    })) : [],
    topProducts: canSeeSales ? topProducts : [],
    lowStock: lowStock.slice(0, 5),
    latestOrders: canSeeOrders ? orders.slice(0, 8) : [],
  };
}
