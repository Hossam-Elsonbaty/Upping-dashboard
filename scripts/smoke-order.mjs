import { randomUUID } from "node:crypto";

export async function testOrder(base) {
  const { SMOKE_CUSTOMER_EMAIL: email, SMOKE_CUSTOMER_PASSWORD: password,
    SMOKE_DASHBOARD_URL: dashboard, SMOKE_OWNER_EMAIL: owner, SMOKE_OWNER_PASSWORD: ownerPassword,
    SMOKE_ORDER_DATA: raw } = process.env;
  if (!email || !password || !dashboard || !owner || !ownerPassword || !raw)
    throw new Error("Configure dedicated smoke customer, owner, dashboard URL and order data first");
  const data = JSON.parse(raw);
  if (data.contact?.email !== email || data.paymentMethod && data.paymentMethod !== "cod")
    throw new Error("Order data must use the dedicated customer and COD");
  async function post(origin, path, body, cookie, extra = {}) {
    const response = await fetch(origin + path, { method: "POST", redirect: "error",
      headers: { "Content-Type": "application/json", Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...extra },
      body: JSON.stringify(body) });
    if (!response.ok) throw new Error(path + " returned " + response.status);
    return response;
  }
  const storeLogin = await post(base, "/api/store/v1/auth/login", { email, password });
  const customerCookie = storeLogin.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  if (!customerCookie) throw new Error("Customer session missing");
  const adminOrigin = new URL(dashboard).origin;
  const adminLogin = await post(adminOrigin, "/api/admin/v1/auth/login", { email: owner, password: ownerPassword });
  const staffCookie = adminLogin.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  if (!staffCookie) throw new Error("Owner session missing");
  let order;
  try {
    const response = await post(base, "/api/store/v1/orders", data, customerCookie, { "Idempotency-Key": randomUUID() });
    order = (await response.json()).orderNumber;
    if (!order) throw new Error("Order number missing; inspect the store before retrying");
  } finally {
    if (order) await post(adminOrigin, "/api/admin/v1/orders/" + encodeURIComponent(order) + "/status",
      { status: "cancelled", note: "Launch smoke test cleanup" }, staffCookie);
  }
}
