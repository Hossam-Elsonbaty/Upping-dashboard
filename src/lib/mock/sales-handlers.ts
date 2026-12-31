import { settings } from "./settings";
import type { NextRequest } from "next/server";
import { hasPermission, type StaffUser } from "@/lib/permissions";
import { csv, nextStatuses, statuses } from "@/lib/sales";
import type { StatusChange } from "@/lib/api/sales-types";
import { forbidden, notFound, problem } from "./http";
import { paginate } from "./catalog-store";
import { restoreStock, sales } from "./sales-store";

const invalid = () => problem(422, "INVALID_ACTION", "Check the action and required fields");
const file = (name: string, rows: (string | number)[][]) =>
  new Response(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=" + name + ".csv",
    },
  });
const json = (data: unknown) => Response.json(data);

async function orders(request: NextRequest, user: StaffUser, id?: string, action?: string) {
  if (!hasPermission(user, ["orders.manage", "orders.ship"])) return forbidden();
  const contact = hasPermission(user, ["customers.contact"]),
    params = request.nextUrl.searchParams;
  if (request.method === "GET") {
    if (id === "new-count") return json({ count: sales.orders.filter((o) => o.status === "placed").length });
    if (id && id !== "export") {
      const order = sales.orders.find((o) => o.orderNumber === id);
      if (order && action === "invoice") {
        const { storeName, contactEmail, contactPhone, address, printLogoUrl } = settings.values;
        return json({ order, store: {storeName, contactEmail, contactPhone, address, printLogoUrl} });
      }
      return order ? json(order) : notFound();
    }
    const q = (params.get("q") ?? "").toLowerCase();
    const cairoDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    });
    const rows = sales.orders.filter((o) => {
      const date = cairoDate.format(new Date(o.placedAt));
      return (
        [o.orderNumber, o.contactName, id !== "export" || contact ? o.contactPhone : ""].some((v) =>
          v?.toLowerCase().includes(q),
        ) &&
        ["channel", "paymentStatus"].every(
          (k) => !params.get(k) || params.get(k) === o[k as "channel" | "paymentStatus"],
        ) &&
        (!params.get("from") || date >= params.get("from")!) &&
        (!params.get("to") || date <= params.get("to")!)
      );
    });
    const filtered = rows.filter((o) => !params.get("status") || params.get("status") === o.status);
    if (id === "export")
      return file("orders", [
        ["Order", "Customer", "Status", "Total"],
        ...filtered.map((o) => [o.orderNumber, o.contactName, o.status, o.total]),
      ]);
    const summaries = filtered.map(({ orderNumber, placedAt, contactName, total, status }) => ({
      orderNumber,
      placedAt,
      contactName,
      total,
      status,
    }));
    return json({
      ...paginate(summaries, params),
      counts: Object.fromEntries(statuses.map((s) => [s, rows.filter((o) => o.status === s).length])),
    });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return invalid();
  const order = sales.orders.find((o) => o.orderNumber === id);
  if (!order) return notFound();
  const manage = hasPermission(user, ["orders.manage"]);
  if (action === "status" && request.method === "POST") {
    const { status, note, carrier, trackingNumber, trackingUrl } = body as StatusChange;
    if (!manage && !["shipped", "out_for_delivery", "delivered"].includes(status)) return forbidden();
    if (!nextStatuses[order.status].includes(status) || (note !== undefined && typeof note !== "string"))
      return invalid();
    if (status === "shipped") {
      if (
        typeof carrier !== "string" ||
        !carrier.trim() ||
        typeof trackingNumber !== "string" ||
        !trackingNumber.trim() ||
        (trackingUrl && (typeof trackingUrl !== "string" || !/^https?:\/\//i.test(trackingUrl)))
      )
        return invalid();
      Object.assign(order, { carrier, trackingNumber, trackingUrl: trackingUrl || "" });
    }
    if (status === "cancelled" && (!note?.trim() || !restoreStock(order, note, user.name))) return invalid();
    if (status === "refunded" && (body as StatusChange).restock && !restoreStock(order, note || status, user.name)) return invalid();
    order.status = status;
    order.history.push({ status, by: user.name, at: new Date().toISOString(), note: note ?? "" });
    if (status === "delivered" && order.paymentMethod === "cod") order.paymentStatus = "collected";
    if (status === "refunded") order.paymentStatus = "refunded";
  } else if (!manage) return forbidden();
  else if (action === "note" && request.method === "PATCH" && typeof body.note === "string")
    order.internalNote = body.note;
  else if (
    action === "collect" &&
    request.method === "POST" &&
    order.paymentMethod === "cod" &&
    order.paymentStatus === "pending" &&
    order.status !== "cancelled"
  )
    order.paymentStatus = "collected";
  else return invalid();
  return json(order);
}

export async function handleSales(
  request: NextRequest,
  user: StaffUser,
  area: string,
  id?: string,
  action?: string,
) {
  if (area === "orders") return orders(request, user, id, action);
  const params = request.nextUrl.searchParams,
    q = (params.get("q") ?? "").toLowerCase();
  if (area === "customers") {
    if (!hasPermission(user, ["customers.view"])) return forbidden();
    if (request.method !== "GET") return notFound();
    const contact = hasPermission(user, ["customers.contact"]);
    const rows = sales.customers
      .map((c) => {
        const orders = sales.orders.filter((o) => o.customerId === c.id);
        return {
          ...c,
          phone: contact ? c.phone : undefined,
          address: contact ? c.address : undefined,
          ordersCount: orders.length,
          lastOrder: orders[0]?.placedAt ?? "",
          totalSpent: orders.reduce((n, o) => n + (o.paymentStatus === "collected" ? o.total : 0), 0),
        };
      })
      .filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q)));
    if (id === "export")
      return file("customers", [
        ["Name", "Email", ...(contact ? ["Phone", "Address"] : []), "Orders", "Spent"],
        ...rows.map((c) => [
          c.name,
          c.email,
          ...(contact ? [c.phone ?? "", c.address ?? ""] : []),
          c.ordersCount,
          c.totalSpent,
        ]),
      ]);
    if (!id) return json(paginate(rows, params));
    const c = rows.find((c) => c.id === id);
    return c
      ? json({
          ...c,
          orders: sales.orders
            .filter((o) => o.customerId === id)
            .map(({ orderNumber, status, total }) => ({ orderNumber, status, total })),
        })
      : notFound();
  }
  if (area === "reviews") {
    if (!hasPermission(user, ["reviews.manage"])) return forbidden();
    if (request.method === "GET")
      return json(
        paginate(
          sales.reviews.filter((r) => !params.get("status") || params.get("status") === r.status),
          params,
        ),
      );
    if (id !== "status" || request.method !== "PATCH") return notFound();
    const input = await request.json().catch(() => null);
    if (
      !input ||
      !Array.isArray(input.ids) ||
      !input.ids.length ||
      !input.ids.every((id: unknown) => sales.reviews.some((r) => r.id === id)) ||
      !["published", "hidden"].includes(input.status)
    )
      return invalid();
    for (const review of sales.reviews.filter((r) => input.ids.includes(r.id))) review.status = input.status;
    return new Response(null, { status: 204 });
  }
  if (!hasPermission(user, ["newsletter.manage"])) return forbidden();
  const rows = sales.subscribers.filter((s) => s.email.toLowerCase().includes(q));
  if (request.method === "GET")
    return id === "export"
      ? file("newsletter", [
          ["Email", "Language", "Subscribed", "Unsubscribed"],
          ...rows.map((s) => [s.email, s.locale, s.subscribedAt, s.unsubscribedAt ?? ""]),
        ])
      : json(paginate(rows, params));
  const subscriber = sales.subscribers.find((s) => s.id === id);
  if (!subscriber || action !== "unsubscribe" || request.method !== "POST") return notFound();
  subscriber.unsubscribedAt ??= new Date().toISOString();
  return new Response(null, { status: 204 });
}
