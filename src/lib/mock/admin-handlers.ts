import type { NextRequest } from "next/server";
import { rolePermissions, hasPermission, type StaffUser } from "@/lib/permissions";
import { settingsSchema, staffSchema, staffConflict, roles } from "@/lib/admin-validation";
import { z } from "zod";
import { settings } from "./settings";
import { staffDirectory, addStaff, queueReset, revokeSessions } from "./auth";
import { listAuditRows } from "./audit-store";
import { paginate } from "./catalog-store";
import { problem, notFound, forbidden } from "./http";
export async function handleAdmin(
  req: NextRequest,
  user: StaffUser,
  area: string,
  id?: string,
  action?: string,
) {
  const params = req.nextUrl.searchParams;
  const method = req.method;
  if (area === "settings" && id === "identity" && method === "GET") {
    if (!hasPermission(user, ["orders.manage", "orders.ship", "settings.manage"])) return forbidden();
    const { storeName, contactEmail, contactPhone, address } = settings.values;
    return Response.json({ storeName, contactEmail, contactPhone, address });
  }
  if (area === "audit") {
    if (!hasPermission(user, ["audit.view"])) return forbidden();
    return method === "GET" && !id ? Response.json(listAuditRows(params)) : notFound();
  }
  if (area === "cache" || area === "settings") {
    if (!hasPermission(user, ["settings.manage"])) return forbidden();
    if (area === "cache") {
      if (method !== "POST" || id !== "revalidate") return notFound();
      settings.refreshedAt = new Date().toISOString();
      return Response.json({ refreshedAt: settings.refreshedAt });
    }
    if (id) return notFound();
    if (method === "GET") return Response.json(settings.values);
    if (method !== "PATCH") return notFound();
    const parsed = settingsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return invalid(parsed.error);
    settings.values = parsed.data;
    return Response.json(settings.values);
  }
  if (!hasPermission(user, ["staff.manage"])) return forbidden();
  if (method === "GET" && id === "permissions") return Response.json(rolePermissions);
  if (method === "GET" && !id) {
    const q = (params.get("q") ?? "").toLowerCase();
    return Response.json(
      paginate(
        staffDirectory().filter((s) => [s.name, s.email, s.role].some((v) => v.toLowerCase().includes(q))),
        params,
      ),
    );
  }
  const input = await req.json().catch(() => null);
  if (!id && method === "POST") {
    const parsed = staffSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (staffDirectory().some((s) => s.email === parsed.data.email))
      return problem(409, "DUPLICATE_EMAIL", "Email already in use", { email: "duplicateValue" });
    return Response.json(addStaff(parsed.data), { status: 201 });
  }
  const record = staffDirectory().find((s) => s.id === id);
  if (!record) return notFound();
  if (action === "reactivate" && method === "POST") {
    record.active = true;
    return Response.json(record);
  }
  if (action === "reset-password" && method === "POST") {
    if (!record.active) return notFound();
    if (input && Object.keys(input).length) return problem(422, "VALIDATION_ERROR", "Unexpected fields");
    queueReset(record.email);
    return new Response(null, { status: 204 });
  }
  if (!((action === "deactivate" && method === "POST") || (action === "role" && method === "PATCH")))
    return notFound();
  const role = action === "deactivate" ? null : z.enum(roles).safeParse(input?.role);
  if (role && !role.success) return invalid(role.error);
  const next = role?.data ?? null;
  const conflict = staffConflict(
    record,
    user.email,
    staffDirectory().filter((s) => s.active && s.role === "Owner").length,
    next,
  );
  if (conflict) return problem(409, "CONFLICT", "Staff change forbidden", { role: conflict });
  if (next) record.role = next;
  else record.active = false;
  revokeSessions(record.email);
  return Response.json(record);
}
function invalid(error: z.ZodError) {
  return problem(
    422,
    "VALIDATION_ERROR",
    "Check the form",
    Object.fromEntries(error.issues.map((i) => [i.path.join("."), "checkForm"])),
  );
}
