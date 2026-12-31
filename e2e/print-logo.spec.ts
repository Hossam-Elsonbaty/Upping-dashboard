import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { demoSession, languages } from "./session";

for (const language of languages) {
  for (const width of [390, 1280]) {
    test(`print logo settings and documents (${language}, ${width}px)`, async ({ page }) => {
      await demoSession(page, language);
      await page.setViewportSize({ width, height: 960 });
      const url = "https://example.com/print-logo.png";
      await page.route(url, route => route.fulfill({ path: "public/images/brand/icon-192.png", contentType: "image/png" }));
      const original = await (await page.request.get("/api/admin/v1/settings")).json();
      await mkdir("evidence/print-logo", { recursive: true });
      try {
        await page.goto("/settings");
        const input = page.getByLabel(language === "en" ? "Print logo URL" : "رابط شعار الطباعة");
        await input.fill("http://example.com/logo.png");
        await page.getByRole("button", { name: language === "en" ? "Save changes" : "حفظ التغييرات", exact: true }).click();
        await expect(page.getByText(language === "en" ? "Enter a valid HTTPS URL." : "أدخل رابط HTTPS صالحاً.")).toBeVisible();
        await input.fill(url);
        await expect(page.getByRole("img", { name: language === "en" ? "Print logo preview" : "معاينة شعار الطباعة" })).toBeVisible();
        await page.getByRole("button", { name: language === "en" ? "Save changes" : "حفظ التغييرات", exact: true }).click();
        await expect.poll(async () => (await (await page.request.get("/api/admin/v1/settings")).json()).printLogoUrl).toBe(url);
        const id = language === "ar" ? "UP-48218" : "UP-48219";
        await page.emulateMedia({ media: "print" });
        for (const kind of ["invoice", "packing"]) {
          await page.goto("/orders/print?kind=" + kind + "&ids=" + id);
          const doc = page.locator("article[lang]");
          await expect(doc).toHaveAttribute("lang", language);
          await expect(doc.locator("img").first()).toHaveAttribute("src", url);
          await doc.locator("img").first().evaluate((image: HTMLImageElement) => image.decode());
          await page.screenshot({ path: `evidence/print-logo/${kind}-${language}-${width}.png`, fullPage: true });
        }
        await page.emulateMedia({ media: "screen" });
        await page.goto("/settings");
        await page.getByRole("button", { name: language === "en" ? "Clear print logo" : "مسح شعار الطباعة" }).click();
        await expect(input).toHaveValue("");
        await page.getByRole("button", { name: language === "en" ? "Save changes" : "حفظ التغييرات", exact: true }).click();
        await expect.poll(async () => (await (await page.request.get("/api/admin/v1/settings")).json()).printLogoUrl).toBe("");
        await page.emulateMedia({ media: "print" });
        await page.goto("/orders/print?kind=invoice&ids=" + id);
        await expect(page.locator("article").getByRole("img", { name: "Upping" })).toHaveJSProperty("tagName", "svg");
      } finally {
        await page.request.patch("/api/admin/v1/settings", { data: original });
      }
    });
  }
}

