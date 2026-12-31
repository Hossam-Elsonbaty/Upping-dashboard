import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { demoSession, languages } from "./session";

for (const language of languages) {
  for (const width of [390, 1280]) {
    for (const scale of [1, 2, 3]) {
      test.describe(`vector logo ${language} ${width}px ${scale}x`, () => {
        test.use({ viewport: { width, height: 960 }, deviceScaleFactor: scale });
        test("wordmark and mark remain vector and unmirrored", async ({ page }) => {
          await mkdir("evidence/vector-logo", { recursive: true });
          await demoSession(page, language);
          const capture = async (name: string) => {
            await page.screenshot({ path: `evidence/vector-logo/${name}-${language}-${width}-${scale}x.png`, fullPage: true });
          };
          await page.goto("/login");
          const logo = page.getByRole("img", { name: "Upping" });
          await expect(logo).toHaveJSProperty("tagName", "svg");
          await expect(logo).toHaveAttribute("viewBox", "64 308 896 408");
          await expect(logo.locator("path")).toHaveCount(7);
          await expect(logo).toHaveCSS("transform", "none");
          await capture("login");
          await page.goto("/");
          if (width === 390) {
            await page.getByRole("button", { name: language === "en" ? "Open navigation" : "فتح التنقل", exact: true }).click();
          }
          const sidebarLogo = page.locator("aside, [role=dialog]").getByRole("img", { name: "Upping" }).first();
          await expect(sidebarLogo).toBeVisible();
          await expect(sidebarLogo).toHaveCSS("transform", "none");
          await capture("sidebar");
          await page.emulateMedia({ media: "print" });
          const id = language === "ar" ? "UP-48218" : "UP-48219";
          await page.goto("/orders/print?kind=invoice&ids=" + id);
          const invoiceLogo = page.locator("article[lang]").getByRole("img", { name: "Upping" });
          await expect(invoiceLogo).toHaveJSProperty("tagName", "svg");
          await expect(invoiceLogo).toHaveCSS("transform", "none");
          await capture("invoice");
        });
      });
    }
  }
}
