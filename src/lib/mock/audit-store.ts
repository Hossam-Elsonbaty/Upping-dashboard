import type { AuditEntry } from "@/lib/api/audit";
import { db, paginate } from "./catalog-store";
import { marketing } from "./marketing-store";
import { sales } from "./sales-store";
import { settings } from "./settings";
import { staffDirectory, identityContext } from "./auth";

const memory = globalThis as typeof globalThis & {
  uppingAudit?: { rows: Omit<AuditEntry, "actorName">[]; pending: Promise<void> };
};
const audit = (memory.uppingAudit ??= { rows: [], pending: Promise.resolve() });
function snapshot() {
  const state = new Map<string, string>();
  function add(entity: string, id: string, value: unknown) {
    state.set(entity + "/" + id, JSON.stringify(value));
  }
  for (const p of db.products) add("products", p.id, p);
  for (const kind of ["categories", "brands"] as const) for (const r of db.taxonomy[kind]) add(kind, r.id, r);
  for (const { id, alt, bytes } of db.media) add("media", id, { alt, bytes });
  for (const { id, variantId, qtyDelta, onHand, type } of db.movements)
    add("inventory", id, { variantId, qtyDelta, onHand, type });
  for (const kind of ["banners", "announcements", "offers", "promos"] as const)
    for (const r of marketing[kind]) add(kind === "promos" ? "promo-codes" : kind, r.id, r);
  for (const o of sales.orders)
    add("orders", o.orderNumber, {
      status: o.status,
      paymentStatus: o.paymentStatus,
      internalNoteSet: !!o.internalNote,
      trackingSet: !!o.trackingNumber,
      historyCount: o.history.length,
    });
  for (const r of sales.reviews) add("reviews", r.id, { status: r.status });
  for (const s of sales.subscribers) add("newsletter", s.id, { unsubscribedAt: s.unsubscribedAt });
  for (const s of staffDirectory()) add("staff", s.id, { role: s.role, active: s.active });
  add("settings", "store", settings.values);
  add("cache", "storefront", { refreshedAt: settings.refreshedAt });
  return state;
}
export function listAuditRows(params: URLSearchParams) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return paginate(
    audit.rows
      .map((r) => ({ ...r, actorName: staffDirectory().find((s) => s.id === r.actor)?.name ?? r.actor }))
      .filter((r) => {
        const day = date.format(new Date(r.at));
        return (
          (["actor", "entity", "action"] as const).every((k) =>
            (k === "actor" ? r.actor + " " + r.actorName : r[k])
              .toLowerCase()
              .includes((params.get(k) ?? "").toLowerCase()),
          ) &&
          (!params.get("from") || day >= params.get("from")!) &&
          (!params.get("to") || day <= params.get("to")!)
        );
      }),
    params,
  );
}
// Serialize mock writes so concurrent requests cannot be attributed to the wrong actor.
export function auditWrite(
  method: string,
  segments: string[],
  actor: () => string,
  operation: () => Promise<Response>,
) {
  if (method === "GET" || segments.join("/") === "offers/preview") return operation();
  const run = audit.pending.then(async () => {
    let who = actor();
    const before = snapshot();
    const response = await operation();
    if (!response.ok) return response;
    await identityContext.getStore()?.commit();
    if (segments.join("/") === "auth/login") {
      const user = await response.clone().json();
      who = staffDirectory().find((s) => s.email === user.email)?.id ?? who;
    }
    const after = snapshot(),
      at = new Date().toISOString();
    const changes = [...new Set([...before.keys(), ...after.keys()])].filter(
      (key) => before.get(key) !== after.get(key),
    );
    const [area, id, sub] = segments;
    const verb =
      ({ POST: "create", PATCH: "update", DELETE: "delete" } as Record<string, string>)[method] ?? method;
    const action =
      sub ??
      (area === "auth" || area === "cache" || ["reorder", "bulk", "status", "adjustments"].includes(id)
        ? id
        : verb);
    if (!changes.length && area === "auth" && who === "anonymous") return response;
    for (const key of changes.length ? changes : [area + "/" + (area === "auth" ? who : (id ?? "store"))]) {
      const [entity, entityId] = key.split("/");
      audit.rows.unshift({
        id: crypto.randomUUID(),
        at,
        actor: who,
        entity,
        entityId,
        action,
        before:
          entity === "auth" && (action === "login" || action === "logout")
            ? { sessionActive: action === "logout" }
            : JSON.parse(before.get(key) ?? "null"),
        after:
          entity === "auth" && (action === "login" || action === "logout")
            ? { sessionActive: action === "login" }
            : JSON.parse(after.get(key) ?? "null"),
      });
    }
    return response;
  });
  audit.pending = run.then(
    () => {},
    () => {},
  );
  return run;
}
