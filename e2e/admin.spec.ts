import { test, expect } from "@playwright/test";
import { demoSession } from "./session";
const api = "/api/admin/v1";
test("settings save, refresh, print identity and before/after audit", async ({ page }) => {
  await demoSession(page, "en");
  const original = await (await page.request.get(api + "/settings")).json();
  try {
    await page.goto("/settings");
    await page.getByLabel("Store name · EN").fill("Upping Test Store");
    await page.getByLabel("Store email").fill("store@example.test");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Refresh storefront" }).click();
    await expect(page.getByText("Storefront refresh requested", { exact: true })).toBeVisible();
    for (const kind of ["invoice", "packing"]) {
      await page.goto("/orders/print?ids=UP-48219&kind=" + kind);
      await expect(page.locator("article")).toContainText("Upping Test Store");
      await expect(page.locator("article")).toContainText("store@example.test");
    }
    await page.goto("/audit-log?entity=settings&actor=staff-1&action=update");
    await page.getByRole("button", { name: "View changes" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("pre").first()).toContainText(original.storeName.en);
    await expect(dialog.locator("pre").last()).toContainText("Upping Test Store");
  } finally {
    expect((await page.request.patch(api + "/settings", { data: original })).ok()).toBe(true);
  }
});
test("staff lifecycle enforces role and session changes and audits credential operations", async ({
  page,
  playwright,
}) => {
  await demoSession(page, "en");
  const personnel = await (await page.request.get(api + "/staff")).json();
  const owner = personnel.items.find((p: { role: string }) => p.role === "Owner");
  for (const [action, input] of [
    ["role", { role: "Admin" }],
    ["deactivate", {}],
  ] as const) {
    const response = await page.request.fetch(api + "/staff/" + owner.id + "/" + action, {
      method: action === "role" ? "PATCH" : "POST",
      data: input,
    });
    expect(response.status()).toBe(409);
  }
  await page.goto("/staff");
  await page.getByRole("button", { name: "Create staff member" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("Test Operator");
  const email = "operator@example.test";
  await dialog.getByLabel("Email address").fill(email);
  await expect(dialog.locator('input[type=password]')).toHaveCount(0);
  await dialog.getByRole("button", { name: "Confirm action" }).click();
  const person = page.locator("article").filter({ hasText: "Test Operator" });
  await expect(person).toBeVisible();
  const staffLogin = await playwright.request.newContext({ baseURL: "http://127.0.0.1:4173" });
  try {
    const login = (password: string) => staffLogin.post(api + "/auth/login", { data: { email, password } });
    async function reset(newPassword: string) {
      await person.getByRole("button", { name: "Send reset email" }).click();
      await expect(dialog.locator('input[type=password]')).toHaveCount(0);
      await dialog.getByRole("button", { name: "Confirm action" }).click();
      await expect(dialog).toHaveCount(0);
      expect((await staffLogin.post(api + "/auth/reset-password", {data:{email,code:"123456",newPassword}})).status()).toBe(204);
    }
    await reset("TestPass123");
    expect((await login("TestPass123")).ok()).toBe(true);
    await person.getByRole("button", { name: "Change role" }).click();
    await dialog.getByRole("combobox").selectOption("ContentEditor");
    await dialog.getByRole("button", { name: "Confirm action" }).click();
    await expect(person).toContainText(/content editor/i);
    expect((await staffLogin.get(api + "/auth/me")).status()).toBe(401);
    await reset("NextPass123");
    expect((await login("TestPass123")).status()).toBe(401);
    expect((await login("NextPass123")).ok()).toBe(true);
    await person.getByRole("button", { name: "Deactivate account" }).click();
    await dialog.getByRole("button", { name: "Confirm action" }).click();
    await expect(person).toContainText("Inactive");
    expect((await login("NextPass123")).status()).toBe(401);
    const audit = await (await page.request.get(api + "/audit?entity=staff&actor=staff-1")).json();
    expect(audit.items.map((x: { action: string }) => x.action)).toEqual(
      expect.arrayContaining(["create", "role", "reset-password", "deactivate"]),
    );
    expect(JSON.stringify(audit)).not.toMatch(/TestPass123|NextPass123|operator@example/);
  } finally {
    await staffLogin.dispose();
  }
});
test("Admin can change settings and inspect audit while staff administration requires Owner", async ({
  page,
}) => {
  await demoSession(page, "en", "admin");
  for (const area of ["settings", "audit"])
    expect((await page.request.get(api + "/" + area)).ok()).toBe(true);
  expect((await page.request.get(api + "/staff")).status()).toBe(403);
  await page.goto("/staff");
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
});
test("dashboard waiting orders, low stock, sales and rankings reconcile to source records", async ({
  page,
}) => {
  await demoSession(page, "en");
  const get = async (path: string) => (await page.request.get(api + path)).json();
  const summary = await get("/dashboard/summary");
  expect(summary.awaitingAction).toBe((await get("/orders?status=placed")).total);
  const low = await get("/products?status=active&stock=low&limit=100");
  expect(summary.lowStockCount).toBe(low.total);
  for (const p of summary.lowStock)
    expect(low.items).toContainEqual(expect.objectContaining({ id: p.id, onHand: p.onHand }));
  expect(summary.salesSeries).toHaveLength(14);
  expect(summary.salesSeries.at(-1).sales).toBe(summary.salesToday);
  const delivered = await get("/orders?status=delivered&limit=100");
  const units = new Map<string, number>();
  for (const row of delivered.items) {
    const o = await get("/orders/" + row.orderNumber);
    for (const line of o.items) units.set(line.productId, (units.get(line.productId) ?? 0) + line.quantity);
  }
  for (const p of summary.topProducts) expect(p.unitsSold).toBe(units.get(p.id));
});
test("production pages enforce CSP, private indexing and security headers", async ({ page }) => {
  await demoSession(page, "en");
  const response = await page.goto("/settings");
  const h = response!.headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  if (process.env.PLAYWRIGHT_USE_BUILD === "1")
    expect(h["content-security-policy"]).not.toContain("unsafe-eval");
  expect(h["x-robots-tag"]).toContain("noindex");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  const apiResponse = await page.request.get(api + "/settings");
  expect(apiResponse.headers()["cache-control"]).toContain("no-store");
  expect(apiResponse.headers()["content-security-policy"]).toContain("default-src 'none'");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});
