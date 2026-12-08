import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { demoSession, languages } from "./session";

for (const language of languages) {
  const id = language === "ar" ? "UP-48218" : "UP-48219";
  const screens = [
    ["orders", "/orders", '[data-testid="orders-list"]'],
    ["order-detail", "/orders/" + id, 'a[href^="tel:"]'],
    ["invoice", "/orders/print?kind=invoice&ids=" + id, "article[lang]"],
    ["packing-slip", "/orders/print?kind=packing&ids=" + id, "article[lang]"],
    ["customers", "/customers", '[data-testid="customers-list"]'],
    ["customer-detail", "/customers/1", 'main a[href^="/orders/"]'],
    ["reviews", "/reviews", '[data-testid="reviews-list"]'],
    ["newsletter", "/newsletter", '[data-testid="newsletter-list"]'],
  ];
  for (const width of [360, 390, 768, 1280])
    test(`sales overflow and evidence (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 900 });
      await demoSession(page, language);
      await mkdir("evidence/phase-d", { recursive: true });
      for (const [name, path, ready] of screens) {
        await page.goto(path);
        await page.locator(ready).first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(
          width,
        );
        if (width === 390 || width === 1280)
          await page.screenshot({
            path: `evidence/phase-d/${name}-${language}-${width}.png`,
            fullPage: true,
            animations: "disabled",
          });
      }
    });
  for (const [name, path, ready] of screens)
    test(`axe sales ${name} (${language})`, async ({ page }) => {
      await demoSession(page, language);
      await page.goto(path);
      await page.locator(ready).first().waitFor();
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze())
          .violations,
      ).toEqual([]);
    });
}
