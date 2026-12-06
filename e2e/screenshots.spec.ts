import { expect, test, type Page } from "@playwright/test";
import { messages } from "../src/lib/i18n";
import { demoSession, languages } from "./session";

const tabs = ["general", "variants", "images", "ingredients", "stock", "seo"] as const;
const screens = [
  { name: "home", path: "/", heading: "welcome", ready: "bestSellers" },
  { name: "products", path: "/products", heading: "products", ready: "products" },
  { name: "categories", path: "/categories", heading: "categories", ready: "categories" },
  { name: "brands", path: "/brands", heading: "brands", ready: "brands" },
  { name: "media", path: "/media", heading: "media", ready: "media" },
  { name: "login", path: "/login", heading: "loginTitle", ready: null },
] as const;

async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = Array.from(document.querySelectorAll<HTMLImageElement>("main img"));
    images.forEach((image) => { image.loading = "eager"; });
    await Promise.all(images.map((image) => image.decode()));
  });
  await page.screenshot({ path: "evidence/screenshots/" + name + ".png", fullPage: true, animations: "disabled" });
}

for (const language of languages) {
  const t = messages[language];
  for (const width of [390, 1280]) {
    test(`screenshot evidence (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 960 });
      await demoSession(page, language);
      for (const screen of screens) {
        await page.goto(screen.path);
        await expect(page.getByRole("heading", { level: 1, name: t[screen.heading], exact: true })).toBeVisible();
        if (screen.name === "home") await page.getByRole("heading", { name: t.bestSellers, exact: true }).waitFor();
        else if (screen.name === "media") await page.getByRole("list", { name: t.media, exact: true }).waitFor();
        else if (screen.ready) await page.getByRole("table", { name: t[screen.ready], exact: true }).waitFor();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await capture(page, screen.name + "-" + language + "-" + width);
      }
      await page.goto("/products/1");
      await page.getByRole("heading", { level: 1, name: language === "ar" ? "صبغة شفاه مخملية" : "Velvet Lip Tint" }).waitFor();
      for (const tab of tabs) {
        await page.getByRole("tab", { name: t[tab], exact: true }).click();
        await expect(page.getByRole("tabpanel")).toBeVisible();
        await page.evaluate(() => window.scrollTo(0, 0));
        await capture(page, "product-" + tab + "-" + language + "-" + width);
      }
    });
  }
}
