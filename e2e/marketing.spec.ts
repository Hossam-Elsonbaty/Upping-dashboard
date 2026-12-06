import { expect, test } from "@playwright/test";
import { messages } from "../src/lib/i18n";
import { demoSession, languages } from "./session";

test.describe("banner management", () => {
  test.describe.configure({ mode: "serial" });
  for (const language of languages) {
    const t = messages[language];
    for (const width of [390, 1280]) {
      test(`create, schedule, preview and reorder a two-image banner (${language}, ${width}px)`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width, height: 960 });
        await demoSession(page, language);
        await page.goto("/banners");
        await page.getByRole("link", { name: t.addBanner, exact: true }).click();
        const suffix = language + "-" + width;
        const names = { en: "Playwright banner " + suffix, ar: "لافتة اختبار " + suffix };

        await page.getByRole("textbox", { name: t.bannerTitle + " · " + t.english, exact: true }).fill(names.en);
        await page.getByRole("textbox", { name: t.bannerTitle + " · " + t.arabic, exact: true }).fill(names.ar);
        await page.getByRole("textbox", { name: t.alt + " · " + t.english, exact: true }).fill("Banner photo");
        await page.getByRole("textbox", { name: t.alt + " · " + t.arabic, exact: true }).fill("صورة اللافتة");
        await page.getByRole("textbox", { name: t.buttonLabel + " · " + (language === "ar" ? t.arabic : t.english) }).fill(language === "ar" ? "تسوّقي الآن" : "Shop now");
        await page.getByRole("combobox", { name: t.linkType, exact: true }).selectOption("category");
        await page.getByRole("combobox", { name: t.category, exact: true }).selectOption("Skincare");

        const images = [
          [t.desktopImage, language === "ar" ? "مجموعة فروة الرأس والشعر" : "Scalp and hair set"],
          [t.mobileImage, language === "ar" ? "مجموعة العناية بالبشرة" : "Skincare collection"],
        ];
        for (const [slot, name] of images) {
          await page.getByRole("button", { name: t.chooseImage + " · " + slot }).click();
          const picker = page.getByRole("dialog", { name: t.pickMedia });
          await picker.getByRole("button", { name, exact: true }).click();
          await picker.getByRole("button", { name: t.chooseImage, exact: true }).click();
        }

        await page.getByLabel(t.startsAt, { exact: true }).fill("2035-01-02T09:00");
        await page.getByLabel(t.endsAt, { exact: true }).fill("2035-01-10T09:00");
        for (const preview of [t.desktopPreview, t.mobilePreview]) {
          const panel = page.getByRole("region", { name: preview, exact: true });
          await expect(panel.getByRole("img")).toBeVisible();
          await expect(panel).toContainText(names[language]);
        }
        const submitted = page.waitForResponse((response) => response.url().endsWith("/api/admin/v1/banners") && response.request().method() === "POST");
        await page.getByRole("button", { name: t.save, exact: true }).click();
        const saved = await submitted;
        expect(saved.status()).toBe(201);
        const record = await saved.json();
        expect(record).toMatchObject({ desktopMediaId: "5", mobileMediaId: "3", status: "scheduled", startsAt: "2035-01-02T07:00:00.000Z" });
        await expect(page).toHaveURL(/\/banners$/);
        const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: names[language], exact: true }) });
        await expect(row).toContainText(t.scheduled);
        await row.getByRole("button", { name: t.moveUp + " · " + names[language] }).click();
        await expect.poll(async () => (await (await page.request.get("/api/admin/v1/banners/" + record.id)).json()).sortOrder).toBe(record.sortOrder - 1);

        await row.getByRole("link", { name: names[language], exact: true }).click();
        await expect(page.getByRole("region", { name: t.mobilePreview }).getByRole("img")).toBeVisible();
        await expect(page.getByRole("combobox", { name: t.category, exact: true })).toHaveValue("Skincare");
        await page.getByRole("link", { name: t.cancel, exact: true }).click();
        await row.getByRole("button", { name: t.delete + " · " + names[language] }).click();
        await page.getByRole("dialog", { name: t.deleteBanner }).getByRole("button", { name: t.delete, exact: true }).click();
        await expect(row).toHaveCount(0);
      });
    }
  }
});

for (const language of languages) {
  const t = messages[language];
  for (const width of [390, 1280]) {
    test(`wizard draft, offer preview, end offer and redeemable promo management (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 960 });
      await demoSession(page, language);
      await page.goto("/offers");
      await page.getByRole("link", { name: t.addOffer, exact: true }).click();
      const suffix = language + "-" + width;
      const names = { en: "Playwright offer " + suffix, ar: "عرض اختبار " + suffix };
      const next = page.getByRole("button", { name: t.nextStep, exact: true });
      await next.click();
      await expect(page.getByRole("heading", { name: t.offerBasics, exact: true })).toBeVisible();
      const englishName = page.getByRole("textbox", { name: t.offerName + " · " + t.english, exact: true });
      await englishName.fill(names.en);
      await page.getByRole("textbox", { name: t.offerName + " · " + t.arabic, exact: true }).fill(names.ar);
      await page.getByRole("spinbutton", { name: t.discountValue }).fill("50");
      await next.click();
      const secondPage = page.waitForResponse((response) => response.url().includes("/api/admin/v1/offers/targets?") && new URL(response.url()).searchParams.get("page") === "2");
      await page.getByRole("button", { name: t.next, exact: true }).click();
      expect((await secondPage).ok()).toBe(true);
      await expect(page.getByRole("heading", { name: t.targets, exact: true })).toBeVisible();

      await page.getByRole("searchbox", { name: t.targetSearch }).fill("Velvet Lip Tint");
      const target = page.getByRole("group", { name: t.availableTargets }).getByRole("button", { name: language === "ar" ? "صبغة شفاه مخملية" : "Velvet Lip Tint", exact: true });
      await target.click();
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: t.previousStep, exact: true }).click();
      await expect(englishName).toHaveValue(names.en);
      await next.click();
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await next.click();
      await page.getByLabel(t.startsAt).fill("2035-02-01T09:00");
      await page.getByLabel(t.endsAt).fill("2035-02-06T09:00");
      await next.click();
      const preview = page.getByRole("table", { name: t.previewPrices, exact: true });
      await expect(preview.getByRole("cell", { name: language === "en" ? "EGP 540" : "540 ج.م", exact: true })).toBeVisible();
      await expect(preview.getByRole("cell", { name: language === "en" ? "EGP 360" : "360 ج.م", exact: true })).toBeVisible();
      await page.getByRole("button", { name: t.saveOffer, exact: true }).click();
      await expect(page).toHaveURL(/\/offers$/);
      const row = page.getByRole("row").filter({ hasText: names[language] });
      await expect(row).toContainText(t.scheduled);
      await row.getByRole("button", { name: t.endNow + " · " + names[language] }).click();
      await page.getByRole("dialog", { name: t.endOffer }).getByRole("button", { name: t.endNow, exact: true }).click();
      await expect(row).toContainText(t.ended);

      await page.goto("/promo-codes");
      await page.getByRole("button", { name: t.viewUsage + " · UPPING10" }).click();
      const usage = page.getByRole("dialog", { name: t.promoOrders });
      await expect(usage.getByRole("cell", { name: "UP-48219" })).toBeVisible();
      await usage.getByRole("button", { name: t.close, exact: true }).click();
      await page.getByRole("button", { name: t.addPromo, exact: true }).click();
      const promo = page.getByRole("dialog", { name: t.addPromo });
      const code = "PW-" + suffix.toUpperCase();
      await promo.getByRole("textbox", { name: t.promoCode, exact: true }).fill(code.toLowerCase());
      await promo.getByRole("combobox", { name: t.discountType }).selectOption("fixed");
      await promo.getByRole("spinbutton", { name: t.discountValue }).fill("50");
      await promo.getByRole("spinbutton", { name: t.minSubtotal }).fill("500");
      await promo.getByRole("spinbutton", { name: t.usageLimit }).fill("8");
      await promo.getByRole("spinbutton", { name: t.perUserLimit }).fill("1");
      await promo.getByRole("button", { name: t.save, exact: true }).click();
      await expect(promo).toBeHidden();
      const promoRow = page.getByRole("row").filter({ hasText: code });
      await expect(promoRow).toContainText(t.active);
      await promoRow.getByRole("button", { name: t.edit + " · " + code }).click();
      const edit = page.getByRole("dialog", { name: t.editPromo });
      await expect(edit.getByRole("spinbutton", { name: t.minSubtotal })).toHaveValue("500");
      await edit.getByRole("checkbox", { name: t.active, exact: true }).uncheck();
      await edit.getByRole("button", { name: t.save, exact: true }).click();
      await expect(promoRow).toContainText(t.inactive);
    });
  }

  test(`create, edit and delete a scheduled announcement (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: language === "en" ? 390 : 1280, height: 960 });
    await demoSession(page, language);
    await page.goto("/announcements");
    const names = { en: "Playwright announcement " + language, ar: "إعلان اختبار " + language };
    await page.getByRole("button", { name: t.addAnnouncement, exact: true }).click();
    const create = page.getByRole("dialog", { name: t.addAnnouncement });
    await create.getByRole("textbox", { name: t.announcementText + " · " + t.english, exact: true }).fill(names.en);
    await create.getByRole("textbox", { name: t.announcementText + " · " + t.arabic, exact: true }).fill(names.ar);
    await create.getByRole("textbox", { name: t.link, exact: true }).fill("/offers");
    await create.getByLabel(t.startsAt, { exact: true }).fill("2035-02-01T09:00");
    await create.getByRole("button", { name: t.save, exact: true }).click();
    const row = page.getByRole("row").filter({ hasText: names[language] });
    await expect(row).toContainText(t.scheduled);
    await row.getByRole("button", { name: t.edit + " · " + names[language] }).click();
    const edit = page.getByRole("dialog", { name: t.editAnnouncement });
    await edit.getByRole("checkbox", { name: t.active, exact: true }).uncheck();
    await edit.getByRole("button", { name: t.save, exact: true }).click();
    await expect(row).toContainText(t.inactive);
    await row.getByRole("button", { name: t.delete + " · " + names[language] }).click();
    await page.getByRole("dialog", { name: t.deleteAnnouncement }).getByRole("button", { name: t.delete, exact: true }).click();
    await expect(row).toHaveCount(0);
  });
}

test("marketing areas enforce permissions at the route and API", async ({ page }) => {
  await demoSession(page, "en", "editor");
  await page.goto("/offers");
  await expect(page.getByRole("heading", { name: "Access denied", exact: true })).toBeVisible();
  expect((await page.request.get("/api/admin/v1/banners")).status()).toBe(200);
  expect((await page.request.get("/api/admin/v1/offers")).status()).toBe(403);
  expect((await page.request.get("/api/admin/v1/promo-codes")).status()).toBe(403);
});

test("an active offer changes the mock catalog price and ending it restores the base price", async ({ page }) => {
  await demoSession(page, "en");
  const catalog = "/api/admin/v1/products?q=Silk%20Satin%20Lipstick";
  const row = async () => (await (await page.request.get(catalog)).json()).items.find((item: { id: string }) => item.id === "3");
  const price = (await row()).priceFrom;
  const start = new Date(Date.now() - 3600000).toISOString();
  const end = new Date(Date.now() + 3600000).toISOString();
  const response = await page.request.post("/api/admin/v1/offers", { data: {
    name: { en: "Active price proof", ar: "اختبار سعر العرض" }, type: "percent", value: 50,
    targets: [{ kind: "products", id: "3" }], startsAt: start, endsAt: end,
  } });
  expect(response.status()).toBe(201);
  const created = await response.json();
  expect(created.status).toBe("active");
  expect(await row()).toMatchObject({ priceFrom: price / 2, onOffer: true });
  expect((await page.request.post("/api/admin/v1/offers/" + created.id + "/end", { data: {} })).status()).toBe(200);
  expect(await row()).toMatchObject({ priceFrom: price });
});
