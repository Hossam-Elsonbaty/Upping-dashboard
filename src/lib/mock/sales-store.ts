import type { Customer, Order, Review, Subscriber } from "@/lib/api/sales-types";
import { statuses } from "@/lib/sales";
import { db } from "./catalog-store";

function seed() {
  const names = [
    "Mariam Ali",
    "ندى حسن",
    "Salma Adel",
    "نور عمر",
    "Hana Sami",
    "ليلى أحمد",
    "Omar Said",
    "ريم عادل",
  ];
  const customers: Customer[] = names.map((name, i) => ({
    id: String(i + 1),
    name,
    email: "customer" + (i + 1) + "@example.test",
    phone: "0101234567" + i,
    address: 12 + i + " شارع النيل، القاهرة",
    ordersCount: 0,
    lastOrder: "",
    totalSpent: 0,
  }));
  const orders: Order[] = Array.from({ length: 40 }, (_, i) => {
    const customer = customers[i % customers.length];
    const product = db.products[i % db.products.length],
      variant = product.variants[0],
      quantity = 1 + (i % 2);
    const status = statuses[i % 6],
      locale = (i + Math.floor(i / 12)) % 2 ? "ar" : "en",
      subtotal = quantity * variant.price;
    const orderNumber = "UP-" + (48219 - i),
      placedAt = new Date(Date.now() - (i + 1) * 3600000).toISOString();
    const stages =
      status === "cancelled"
        ? (["placed", "cancelled"] as const)
        : statuses.slice(0, status === "refunded" ? 4 : statuses.indexOf(status) + 1);
    const history = [...stages, ...(status === "refunded" ? ["refunded" as const] : [])].map((s, j) => ({
      status: s,
      at: new Date(Date.parse(placedAt) + 60000 * j).toISOString(),
      by: j ? "Nour Ahmed" : customer.name,
      note: "",
    }));
    const discount = i % 5 === 0 ? Math.round(subtotal * 10) / 100 : 0,
      shipping = subtotal >= 600 ? 0 : 20;
    return {
      orderNumber,
      placedAt,
      status,
      locale,
      channel: i % 12 === 3 ? "pos" : "online",
      customerId: customer.id,
      contactName: customer.name,
      contactPhone: customer.phone,
      shippingAddress: customer.address,
      notes: "",
      internalNote: "",
      items: [
        {
          productId: product.id,
          variantId: variant.id,
          name: { ...product.name },
          label: { ...variant.label },
          image: product.images[0]?.thumbnailUrl ?? "",
          quantity,
          unitPrice: variant.price,
          lineTotal: subtotal,
        },
      ],
      paymentMethod: i % 12 === 3 ? "cash" : "cod",
      paymentStatus: status === "refunded" ? "refunded" : status === "delivered" ? "collected" : "pending",
      subtotal,
      discount,
      shipping,
      vatAmount: 0,
      total: subtotal - discount + shipping,
      promoCode: discount ? "UPPING10" : "",
      history,
      carrier: "",
      trackingNumber: "",
      trackingUrl: "",
    };
  });
  const reviews: Review[] = Array.from({ length: 18 }, (_, i) => ({
    id: String(i + 1),
    product: db.products[i].name,
    rating: 3 + (i % 3),
    body: { en: "Lovely texture and easy to apply.", ar: "قوام لطيف وسهل الاستخدام." },
    authorName: names[i % 8],
    verifiedBuyer: i % 3 !== 1,
    status: (["pending", "published", "hidden"] as const)[i % 3],
  }));
  const subscribers: Subscriber[] = customers.map((c, i) => ({
    id: c.id,
    email: c.email,
    locale: i % 2 ? "ar" : "en",
    subscribedAt: orders[i].placedAt,
    unsubscribedAt: null,
  }));
  // Seed balances are post-sale. Preserve the original lot even when it is sold out.
  const lots = new Map(
    orders.flatMap((order) =>
      order.items.map((line) => {
        const variant = db.products
          .find((p) => p.id === line.productId)!
          .variants.find((v) => v.id === line.variantId)!;
        const batch = variant.batches?.[0] ?? {
          batchNo: variant.sku.replace("UP-", "UP-B").replace(/-(\d+)$/, "$1"),
          expiryDate: "2028-07-01",
        };
        return [line.variantId, { batchNo: batch.batchNo, expiryDate: batch.expiryDate }] as const;
      }),
    ),
  );
  return { customers, orders, reviews, subscribers, lots };
}
const memory = globalThis as typeof globalThis & { uppingSales?: ReturnType<typeof seed> };
export const sales = (memory.uppingSales ??= seed());

export function restoreStock(order: Order, reason: string, by: string) {
  const lines = order.items.map((line) => {
    const product = db.products.find((p) => p.id === line.productId);
    const variant = product?.variants.find((v) => v.id === line.variantId);
    return { line, product, variant };
  });
  if (lines.some((entry) => !entry.variant)) return false;
  for (const { line, product, variant } of lines) {
    if (!product || !variant) continue;
    variant.onHand += line.quantity;
    const lot = sales.lots.get(variant.id)!;
    const batches = (variant.batches ??= []);
    const batch = batches.find((b) => b.batchNo === lot.batchNo);
    if (batch) batch.quantityRemaining += line.quantity;
    else batches.push({ ...lot, quantityRemaining: line.quantity });
    product.rowVersion = String(Number(product.rowVersion) + 1);
    db.movements.push({
      id: crypto.randomUUID(),
      variantId: variant.id,
      qtyDelta: line.quantity,
      reason: order.orderNumber + " · " + reason,
      location: "Main",
      type: "sale_return",
      occurredAt: new Date().toISOString(),
      createdBy: by,
      onHand: variant.onHand,
    });
  }
  return true;
}
