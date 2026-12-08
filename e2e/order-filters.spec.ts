import { test, expect } from "@playwright/test";
import { demoSession } from "./session";

test("order filters and tab counts match the filtered CSV across pages", async ({ page }) => {
  await demoSession(page, "en");
  await page.goto("/orders");
  await page.getByRole("combobox", { name: "Channel", exact: true }).selectOption("pos");
  await page.getByRole("combobox", { name: "Payment status", exact: true }).selectOption("collected");
  await page.getByRole("button", { name: /^Delivered \d/ }).click();
  const result = await (
    await page.request.get(
      "/api/admin/v1/orders?channel=pos&paymentStatus=collected&status=delivered&limit=1",
    )
  ).json();
  await expect(page.getByRole("button", { name: "Delivered " + result.total, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(result.pages).toBeGreaterThan(1);
  const csv = await (
    await page.request.get(
      "/api/admin/v1/orders/export?channel=pos&paymentStatus=collected&status=delivered&limit=1",
    )
  ).text();
  expect(csv.split("\r\n")).toHaveLength(result.total + 1);
  await page.getByLabel("From date").fill("2099-01-01");
  await expect(page.getByText("No matching records")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("searchbox").fill("01012345670");
  await expect(page.getByRole("link", { name: "UP-48219", exact: true })).toBeVisible();
});
test("new orders badge and list poll after sixty seconds with optional sound", async ({ page }) => {
  await demoSession(page, "en");
  await page.clock.install();
  let polls = 0,
    lists = 0;
  await page.route("**/api/admin/v1/orders/new-count", (route) =>
    route.fulfill({ json: { count: ++polls } }),
  );
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/admin/v1/orders") lists++;
  });
  await page.goto("/orders");
  await expect(page.getByTestId("orders-list")).toBeVisible();
  await expect(page.getByRole("link", { name: "New orders (1)" })).toBeVisible();
  await page.getByLabel("New order sound").check();
  const before = lists;
  await page.clock.fastForward(60001);
  await expect(page.getByRole("link", { name: "New orders (2)" })).toBeVisible();
  expect(lists).toBeGreaterThan(before);
});
test("warehouse may ship but cannot refund, cancel or collect payment", async ({ page }) => {
  await demoSession(page, "en", "warehouse");
  await page.goto("/orders/UP-48219");
  await expect(page.getByRole("button", { name: "Ship order" })).toBeEnabled();
  for (const name of ["Refund order", "Cancel order", "Mark collected"])
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  for (const [action, data] of [
    ["collect", {}],
    ["status", { status: "cancelled", note: "No" }],
  ] as const) {
    expect((await page.request.post("/api/admin/v1/orders/UP-48219/" + action, { data })).status()).toBe(403);
  }
});
