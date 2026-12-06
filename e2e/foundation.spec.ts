import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { demoSession, languages } from "./session";

for (const language of languages) {
  const english = language === "en";
  for (const width of [390, 1280]) {
    test(`staff login, restricted navigation, 403 and logout (${language}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/orders");
      await expect(page).toHaveURL(/\/login\?returnTo=%2Forders/);
      await page.getByRole("button", { name: language.toUpperCase(), exact: true }).click();
      await page.getByLabel(english ? "Email address" : "البريد الإلكتروني").fill("editor@upping.test");
      await page.locator('input[name="password"]').fill("Upping123!");
      await page.getByRole("button", { name: english ? "Sign in" : "تسجيل الدخول", exact: true }).click();
      await expect(page.getByRole("heading", { name: english ? "Access denied" : "الوصول مرفوض" })).toBeVisible();
      if (width < 1024) {
        await expect(page.getByRole("button", { name: english ? "Collapse sidebar" : "طي القائمة الجانبية" })).toHaveCount(0);
        await page.getByRole("button", { name: english ? "Open navigation" : "فتح التنقل" }).click();
      }
      const nav = page.getByRole("navigation", { name: english ? "Admin dashboard" : "لوحة الإدارة" });
      await expect(nav.getByRole("link", { name: english ? "Products" : "المنتجات", exact: true })).toBeVisible();
      await expect(nav.getByRole("link", { name: english ? "Orders" : "الطلبات", exact: true })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: english ? "Staff" : "الموظفون", exact: true })).toHaveCount(0);
      if (width < 1024) await page.getByRole("button", { name: english ? "Close" : "إغلاق" }).click();
      await page.getByRole("button", { name: english ? "Profile" : "الملف الشخصي", exact: true }).click();
      await page.getByRole("menuitem", { name: english ? "Sign out" : "تسجيل الخروج" }).click();
      await expect(page).toHaveURL(/\/login$/);
      expect((await page.request.get("/api/admin/v1/auth/me")).status()).toBe(401);
    });
  }

  for (const screen of ["login", "dashboard"] as const) {
    test(`axe ${screen} (${language})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      if (screen === "dashboard") await demoSession(page, language);
      await page.goto(screen === "login" ? "/login" : "/");
      await page.getByRole("heading", { level: 1 }).waitFor();
      if (screen === "login") await page.getByRole("button", { name: language.toUpperCase(), exact: true }).click();
      else await page.getByRole("heading", { name: english ? "Top products" : "أكثر المنتجات مبيعًا" }).waitFor();
      expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    });
  }

  for (const width of [360, 768, 1280]) {
    test(`overflow dashboard (${language}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await demoSession(page, language);
      await page.goto("/");
      await page.getByRole("heading", { name: english ? "Top products" : "أكثر المنتجات مبيعًا" }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test("expired staff session offers sign-in and keeps a safe return path", async ({ page }) => {
  await demoSession(page, "en");
  await page.goto("/");
  await page.getByRole("heading", { name: "Top products" }).waitFor();
  expect((await page.request.post("/api/admin/v1/auth/logout", { data: {} })).status()).toBe(204);
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByRole("dialog", { name: "Session expired" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2F/);
});
