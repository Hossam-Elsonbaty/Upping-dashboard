import type { DashboardSummary, OrderStatus } from "@/lib/api/dashboard";
import type { StaffUser } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";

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
    lowStockCount: canSeeStock ? 9 : 0,
    pendingReviews: hasPermission(user, ["reviews.manage"]) ? 12 : 0,
    salesSeries: canSeeSales ? series.map((sales, index) => ({
      date: new Date(now - (13 - index) * 86400000).toISOString(),
      sales,
    })) : [],
    topProducts: canSeeSales ? topProducts : [],
    lowStock: canSeeStock ? topProducts.slice(0, 3).map(({ id, name }, index) => ({ id, name, onHand: index + 2 })) : [],
    latestOrders: canSeeOrders ? orders.slice(0, 8) : [],
  };
}
