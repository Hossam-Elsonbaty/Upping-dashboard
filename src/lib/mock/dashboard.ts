import type { DashboardSummary } from "@/lib/api/dashboard";
import { sales } from "./sales-store";
import type { StaffUser } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";
import { db } from "./catalog-store";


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
  const orders = sales.orders;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });
  const today = orders.filter(order => day.format(new Date(order.placedAt)) === day.format(now));

  return {
    salesToday: canSeeSales ? today.reduce((sum, order) => sum + (order.paymentStatus === "collected" ? order.total : 0), 0) : 0,
    ordersToday: canSeeOrders ? today.length : 0,
    awaitingAction: canSeeOrders ? orders.filter(order => order.status === "placed").length : 0,
    lowStockCount: lowStock.length,
    pendingReviews: hasPermission(user, ["reviews.manage"]) ? sales.reviews.filter(review => review.status === "pending").length : 0,
    salesSeries: canSeeSales ? series.map((sales, index) => ({
      date: new Date(now - (13 - index) * 86400000).toISOString(),
      sales,
    })) : [],
    topProducts: canSeeSales ? topProducts : [],
    lowStock: lowStock.slice(0, 5),
    latestOrders: canSeeOrders ? orders.slice(0, 8).map(({ orderNumber, placedAt, total, status }) => ({ orderNumber, placedAt, total, status })) : [],
  };
}
