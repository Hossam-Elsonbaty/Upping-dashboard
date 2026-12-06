import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { messages } from "../src/lib/i18n";
import { demoSession, languages, type Language } from "./session";

const pages = [
  { path: "/products", title: "products", ready: "products" },
  { path: "/categories", title: "categories", ready: "categories" },
  { path: "/brands", title: "brands", ready: "brands" },
  { path: "/media", title: "media", ready: "media" },
  { path: "/profile", title: "profile", ready: null },
] as const;
const tabs = ["general", "variants", "images", "ingredients", "stock", "seo"] as const;
const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

async function ready(page: Page, language: Language, screen: typeof pages[number]) {
  const t = messages[language];
  await page.goto(screen.path);
  await expect(page.locator("html")).toHaveAttribute("dir", language === "ar" ? "rtl" : "ltr");
  await page.getByRole("heading", { level: 1, name: t[screen.title], exact: true }).waitFor();
  if (screen.ready === "media") await page.getByRole("list", { name: t.media, exact: true }).waitFor();
  else if (screen.ready) await page.getByRole("table", { name: t[screen.ready], exact: true }).waitFor();
}

async function firstProduct(page: Page, language: Language) {
  const t = messages[language];
  await page.goto("/products/1");
  await page.getByRole("heading", { level: 1, name: language === "ar" ? "صبغة شفاه مخملية" : "Velvet Lip Tint" }).waitFor();
  return t;
}

async function expectNoOverflow(page: Page, width: number, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(width);
}

for (const language of languages) {
  for (const screen of pages) {
    test(`axe ${screen.title} (${language})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await demoSession(page, language);
      await ready(page, language, screen);
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
    });
  }

  test(`axe all product editor tabs (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await demoSession(page, language);
    const t = await firstProduct(page, language);
    for (const tab of tabs) {
      await page.getByRole("tab", { name: t[tab], exact: true }).click();
      await expect(page.getByRole("tabpanel")).toBeVisible();
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, tab).toEqual([]);
    }
  });

  for (const width of [360, 768, 1280]) {
    test(`overflow login, profile and catalog including all product editor tabs (${language}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await demoSession(page, language);
      await page.goto("/login");
      await page.getByRole("heading", { level: 1 }).waitFor();
      await expectNoOverflow(page, width, "login");
      for (const screen of pages) {
        await ready(page, language, screen);
        await expectNoOverflow(page, width, screen.title);
      }
      const t = await firstProduct(page, language);
      for (const tab of tabs) {
        await page.getByRole("tab", { name: t[tab], exact: true }).click();
        await expect(page.getByRole("tabpanel")).toBeVisible();
        await expectNoOverflow(page, width, tab);
      }
    });
  }
}
