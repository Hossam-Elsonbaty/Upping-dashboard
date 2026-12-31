import { expect, test } from "@playwright/test";
import { demoSession } from "./session";

test("sidebar and page scrollbar thumbs appear while scrolling and disappear afterward", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await demoSession(page, "ar");
  await page.goto("/");
  const navigation = page.locator(".sidebar nav");
  await expect(navigation).toBeVisible();
  const thumbs = await page.evaluate(() => [
    getComputedStyle(document.documentElement).getPropertyValue("--scroll-thumb").trim(),
    getComputedStyle(document.querySelector(".sidebar nav")!).getPropertyValue("--scroll-thumb").trim(),
  ]);
  expect(thumbs[0]).toBe(thumbs[1]);
  await expect(navigation).not.toHaveAttribute("data-scrolling", "true");
  await navigation.evaluate(element => { element.scrollTop = 150; });
  await expect(navigation).toHaveAttribute("data-scrolling", "true");
  await expect(navigation).not.toHaveAttribute("data-scrolling", "true");
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect(page.locator("html")).toHaveAttribute("data-scrolling", "true");
  await expect(page.locator("html")).not.toHaveAttribute("data-scrolling", "true");
});
