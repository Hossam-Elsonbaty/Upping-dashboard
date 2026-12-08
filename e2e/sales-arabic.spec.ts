import { test, expect } from "@playwright/test";
import { demoSession } from "./session";
import ar from "../src/messages/ar.json";

test("Arabic phone fulfillment at 390px collects COD on delivery", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demoSession(page, "ar");
  const id = "UP-48195";
  await page.goto("/orders");
  await page.getByRole("button", { name: ar.filters, exact: true }).click();
  await page.getByRole("combobox", { name: ar.channel, exact: true }).selectOption("online");
  await page.getByRole("searchbox").fill(id);
  await page.getByRole("link", { name: id, exact: true }).click();
  await expect(page.getByRole("link", { name: ar.call, exact: true })).toHaveAttribute("href", /^tel:\+20/);
  for (const status of ["ship", "out_for_delivery", "deliver"] as const) {
    await page.getByRole("button", { name: ar[status], exact: true }).click();
    if (status === "ship") {
      await page.getByLabel(ar.carrier, { exact: true }).fill("البريد");
      await page.getByLabel(ar.trackingNumber, { exact: true }).fill("EG-390");
    }
    await page.getByRole("dialog").getByRole("button", { name: ar.confirmAction }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByText(ar.cod + " · " + ar.collected, { exact: true })).toBeVisible();
  const detail = await (await page.request.get("/api/admin/v1/orders/" + id)).json();
  expect(detail.history.map((event: { status: string }) => event.status)).toEqual(["placed","shipped","out_for_delivery","delivered"]);
});
