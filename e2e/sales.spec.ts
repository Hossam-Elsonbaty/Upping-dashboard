import { test, expect } from "@playwright/test";
import { demoSession } from "./session";
const api = "/api/admin/v1";
for (const [i, width] of [360, 390].entries())
  test("phone fulfillment, contact and refund at " + width + "px", async ({ page }) => {
    const id = i ? "UP-48207" : "UP-48213";
    await page.setViewportSize({ width, height: 844 });
    await demoSession(page, "en");
    await page.goto("/orders");
    await page.getByRole("searchbox").fill(id);
    await page.getByRole("link", { name: id, exact: true }).click();
    const phone = await page.getByRole("link", { name: "Call", exact: true }).getAttribute("href");
    expect(phone).toMatch(/^tel:\+20\d{10}$/);
    const wa = new URL((await page.getByRole("link", { name: "WhatsApp" }).getAttribute("href"))!);
    expect(wa.pathname.slice(1)).toBe(phone!.slice(5));
    expect(wa.searchParams.get("text")).toBe((i ? "مرحباً، نتواصل معك بخصوص طلبك " : "Hello, we are contacting you about order ") + id);
    const confirm = page.getByRole("button", { name: "Confirm action" });
    await expect(page.getByRole("button", { name: "Mark delivered" })).toBeDisabled();
    await page.getByRole("button", { name: "Internal note" }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("Handle carefully");
    await confirm.click();
    await expect(page.getByText("Handle carefully", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Mark collected" }).click();
    await confirm.click();
    await page.getByRole("button", { name: "Ship order" }).click();
    await page.getByLabel("Carrier", { exact: true }).fill("Courier");
    await page.getByLabel("Tracking number").fill("EG-27");
    await page.getByLabel("Tracking URL").fill("https://example.test/EG-27");
    await confirm.click();
    await expect(page.getByText("Courier · EG-27")).toBeVisible();
    for (const name of ["Out for delivery", "Mark delivered", "Refund order"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await confirm.click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await expect(page.getByRole("button", { name: "Refund order" })).toBeDisabled();
  });
test("cancel requires a reason and restores stock exactly once in the product ledger", async ({ page }) => {
  await demoSession(page, "en");
  const id = "UP-48201";
  const order = await (await page.request.get(api + "/orders/" + id)).json(),
    line = order.items[0];
  const product = async () => (await page.request.get(api + "/products/" + line.productId)).json();
  const before = (await product()).variants[0].onHand;
  await page.goto("/orders/" + id);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Reason").fill("Customer request");
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    (
      await page.request.post(api + "/orders/" + id + "/status", {
        data: { status: "cancelled", note: "again" },
      })
    ).status(),
  ).toBe(422);
  expect((await product()).variants[0].onHand).toBe(before + line.quantity);
  await page.goto("/products/" + line.productId);
  await page.getByRole("tab", { name: /stock/i }).click();
  await page
    .getByRole("button", { name: /movement/i })
    .first()
    .click();
  await expect(page.getByText(id + " · Customer request")).toBeVisible();
});
test("selection survives pagination and bulk printing keeps each order language", async ({ page }) => {
  await demoSession(page, "en");
  await page.goto("/orders");
  await page.getByRole("checkbox", { name: "UP-48219" }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("checkbox", { name: "UP-48208" }).check();
  await page.getByRole("link", { name: "Invoice", exact: true }).click();
  await expect(page.locator("article[lang=en]")).toHaveCount(1);
  await expect(page.locator("article[lang=ar]")).toHaveCount(1);
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = "yes";
    };
  });
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header")).toBeHidden();
});
for (const role of ["owner", "sales"])
  test("customer contact permissions in UI, JSON and CSV for " + role, async ({ page }) => {
    await demoSession(page, "en", role);
    const c = await (await page.request.get(api + "/customers/1")).json();
    expect(Object.hasOwn(c, "phone")).toBe(role === "owner");
    expect(Object.hasOwn(c, "address")).toBe(role === "owner");
    const body = await (await page.request.get(api + "/customers/export")).text();
    expect(body.includes("01012345670")).toBe(role === "owner");
    expect(body.includes("12 شارع النيل، القاهرة")).toBe(role === "owner");
    await page.goto("/customers/1");
    await expect(page.locator("h1")).toHaveText("Mariam Ali");
    await expect(page.getByText("01012345670", { exact: true })).toHaveCount(role === "owner" ? 1 : 0);
    await expect(page.getByText("12 شارع النيل، القاهرة", { exact: true })).toHaveCount(role === "owner" ? 1 : 0);
  });
test("filtered exports include a UTF-8 BOM on all three downloads", async ({ page }) => {
  await demoSession(page, "en");
  for (const [area, q] of [
    ["orders", "UP-48219"],
    ["customers", "ندى"],
    ["newsletter", "customer1"],
  ]) {
    await page.goto("/" + area + "?q=" + encodeURIComponent(q));
    const wait = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const dl = await wait,
      stream = await dl.createReadStream(),
      chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(chunk);
    const content = Buffer.concat(chunks);
    expect([...content.subarray(0, 3)]).toEqual([239, 187, 191]);
    expect(content.toString()).toContain(q);
    expect(content.toString().split("\r\n")).toHaveLength(2);
  }
});
test("moderate multiple reviews, search newsletter and unsubscribe", async ({ page }) => {
  await demoSession(page, "en");
  await page.goto("/reviews");
  const checks = page.getByRole("checkbox");
  await checks.nth(0).check();
  await checks.nth(1).check();
  await page.getByRole("button", { name: "Approve", exact: true }).first().click();
  await expect(page.locator("input:checked")).toHaveCount(0);
  await page.getByRole("button", { name: "Published", exact: true }).click();
  const published = page.locator("article").filter({
    has: page.getByRole("checkbox", { name: "Velvet Lip Tint", exact: true })
  });
  await expect(published).toBeVisible();
  const product = (await published.locator("label").innerText()).trim();
  const hiddenResponse = page.waitForResponse(response =>
    response.url().includes("/reviews") && response.request().method() === "PATCH" && response.ok()
  );
  await published.getByRole("button", { name: "Hide", exact: true }).click();
  await hiddenResponse;
  await expect(page.getByRole("checkbox", { name: product, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Hidden", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: product, exact: true })).toBeVisible();
  await page.goto("/newsletter?q=customer8");
  await page.getByRole("button", { name: "Unsubscribe", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unsubscribe", exact: true }).click();
  await expect(page.getByText(/· Unsubscribed/)).toBeVisible();
});
