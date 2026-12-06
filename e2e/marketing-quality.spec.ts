import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { messages } from "../src/lib/i18n";
import { demoSession, languages, type Language } from "./session";

async function visitMarketing(page: Page, language: Language, inspect: (name: string) => Promise<void>) {
  const t = messages[language];
  const heading = (name: string) => page.getByRole("heading", { name, level: 1, exact: true });
  const visitList = async (path: string, name: string) => {
    await page.goto(path);
    await heading(name).waitFor();
    await page.getByRole("table", { name, exact: true }).waitFor();
    await expect(page.locator("html")).toHaveAttribute("lang", language);
  };

  await visitList("/banners", t.banners);
  await inspect("banners");
  await page.goto("/banners/banner-1");
  await heading(language === "ar" ? "لمسة عناية تصنع الفرق" : "A little care goes a long way").waitFor();
  await expect(page.getByRole("combobox", { name: t.category, exact: true })).toHaveValue("Skincare");
  await expect(page.getByRole("region", { name: t.desktopPreview, exact: true }).getByRole("img")).toBeVisible();
  await expect(page.getByRole("region", { name: t.mobilePreview, exact: true }).getByRole("img")).toBeVisible();
  await inspect("banner-editor");

  await visitList("/announcements", t.announcements);
  await inspect("announcements");
  await page.getByRole("button", { name: t.edit + " · " + (language === "ar" ? "شحن مجاني للطلبات التي تزيد عن 600 ج.م" : "Free shipping on orders over EGP 600"), exact: true }).click();
  const announcement = page.getByRole("dialog", { name: t.editAnnouncement, exact: true });
  await expect(announcement).toBeVisible();
  await inspect("announcement-editor");
  await announcement.getByRole("button", { name: t.close, exact: true }).click();

  await visitList("/offers", t.offers);
  await inspect("offers");
  await page.goto("/offers/offer-2");
  await heading(language === "ar" ? "عروض العناية بالشفاه" : "Weekend lip care").waitFor();
  for (const [name, title] of [["offer-details", t.offerBasics], ["offer-targets", t.targets], ["offer-schedule", t.schedule], ["offer-preview", t.previewPrices]]) {
    await page.getByRole("heading", { name: title, level: 2, exact: true }).waitFor();
    if (name === "offer-targets") await page.getByRole("heading", { name: /\(1\)/, level: 3 }).waitFor();
    if (name === "offer-preview") await page.getByRole("table", { name: title, exact: true }).waitFor();
    await inspect(name);
    if (name !== "offer-preview") await page.getByRole("button", { name: t.nextStep, exact: true }).click();
  }

  await visitList("/promo-codes", t.promos);
  await inspect("promo-codes");
  await page.getByRole("button", { name: t.edit + " · UPPING10", exact: true }).click();
  const promo = page.getByRole("dialog", { name: t.editPromo, exact: true });
  await expect(promo).toBeVisible();
  await inspect("promo-editor");
  await promo.getByRole("button", { name: t.close, exact: true }).click();
  await page.getByRole("button", { name: t.viewUsage + " · UPPING10", exact: true }).click();
  await page.getByRole("dialog", { name: t.promoOrders, exact: true }).getByRole("cell", { name: "UP-48219", exact: true }).waitFor();
  await inspect("promo-usage");
}

for (const language of languages) {
  for (const width of [390, 1280]) {
    test(`axe Phase C screens and dialogs (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 960 });
      await demoSession(page, language);
      await visitMarketing(page, language, async (screen) => {
        const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        expect(scan.violations, screen).toEqual([]);
      });
    });

    test(`Phase C screenshot evidence (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 960 });
      await demoSession(page, language);
      await visitMarketing(page, language, async (screen) => {
        await page.evaluate(async () => {
          await document.fonts.ready;
          const images = Array.from(document.querySelectorAll<HTMLImageElement>("main img"));
          images.forEach((image) => { image.loading = "eager"; });
          await Promise.all(images.map((image) => image.decode()));
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: "evidence/phase-c-screenshots/" + screen + "-" + language + "-" + width + ".png",
          fullPage: true, animations: "disabled",
        });
      });
    });
  }

  for (const width of [360, 768, 1280]) {
    test(`overflow Phase C screens and dialogs (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 960 });
      await demoSession(page, language);
      await visitMarketing(page, language, async (screen) => {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), screen).toBeLessThanOrEqual(width);
        if (screen === "offer-preview") {
          const preview = page.getByRole("region", { name: messages[language].previewPrices, exact: true });
          expect(await preview.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
        }
      });
    });
  }
}
