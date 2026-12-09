import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { demoSession, languages } from "./session";
import { messages } from "../src/lib/i18n";
for (const lang of languages)
  test("axe creation pages and expired session (" + lang + ")", async ({ page }) => {
    const t = messages[lang];
    await demoSession(page, lang);
    async function scan() {
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze())
          .violations,
      ).toEqual([]);
    }
    for (const path of ["/products/new", "/offers/new", "/banners/new"]) {
      await page.goto(path);
      await page.locator("main form").first().waitFor();
      await scan();
    }
    await page.goto("/profile");
    await page.getByRole("heading", { name: t.profile, exact: true }).waitFor();
    await page.request.post("/api/admin/v1/auth/logout", { data: {} });
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
    await page.getByRole("dialog", { name: t.sessionExpired }).waitFor();
    await scan();
  });
