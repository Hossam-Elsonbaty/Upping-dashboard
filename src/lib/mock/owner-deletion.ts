import { NextResponse, type NextRequest } from "next/server";
import type { StaffUser } from "@/lib/permissions";
import { db } from "./catalog-store";
import { marketing } from "./marketing-store";
import { sales } from "./sales-store";
import { forbidden, notFound, problem } from "./http";

export function mockOwnerDeletion(request: NextRequest, user: StaffUser, area: string, id?: string, action?: string): Response | undefined {
  const supported = ["products", "categories", "brands", "offers", "promo-codes"];
  if (request.method === "DELETE" && ["media", "banners", "announcements", ...supported].includes(area) && user.role !== "Owner")
    return forbidden();
  if (!supported.includes(area) || !id || !(request.method === "DELETE" || (request.method === "GET" && action === "deletion-check")))
    return undefined;
  if (user.role !== "Owner") return forbidden();
  const blockers: Record<string, number> = {};
  const add = (key: string, count: number) => { if (count) blockers[key] = count; };
  const rows = area === "products" ? db.products : area === "categories" ? db.taxonomy.categories :
    area === "brands" ? db.taxonomy.brands : area === "offers" ? marketing.offers : marketing.promos;
  const index = rows.findIndex(row => row.id === id);
  if (index < 0) return notFound();
  if (area === "categories" || area === "brands") {
    add("products", db.products.filter(p => (area === "categories" ? p.categoryId : p.brandId) === id).length);
  }
  if (area === "products") {
    const product = db.products.find(p => p.id === id)!;
    const variants = new Set(product.variants.map(v => v.id));
    add("order lines", sales.orders.flatMap(o => o.items).filter(l => l.productId === id).length);
    add("reviews", sales.reviews.filter(r => r.product.en === product.name.en && r.product.ar === product.name.ar).length);
    add("stock levels", product.variants.filter(v => v.onHand > 0).length);
    add("stock movements", db.movements.filter(m => variants.has(m.variantId)).length);
  }
  if (area !== "offers" && area !== "promo-codes") {
    add("offers", marketing.offers.filter(o => o.targets.some(t => t.kind === area && t.id === id)).length);
    const row = rows[index];
    if ("slug" in row && (area === "products" || area === "categories"))
      add("banners", marketing.banners.filter(b => b.linkType === (area === "products" ? "product" : "category") && b.linkTarget === row.slug).length);
  }
  if (area === "promo-codes") add("redemptions", marketing.promos[index].redemptions.length);
  if (request.method === "GET") return NextResponse.json({ blockers, ownedRecords: {} });
  if (Object.keys(blockers).length)
    return problem(409, "CONFLICT", "Remove or reassign related records before deleting.", Object.fromEntries(Object.entries(blockers).map(([k, v]) => [k, String(v)])));
  rows.splice(index, 1);
  return new NextResponse(null, { status: 204 });
}
