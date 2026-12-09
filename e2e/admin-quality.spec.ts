import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { demoSession, languages } from "./session";
import { messages } from "../src/lib/i18n";
for (const language of languages) {
  const t = messages[language];
  const pages = [
    ["settings", "/settings", t.shippingRules],
    ["staff", "/staff", t.permissionMatrix],
    ["audit", "/audit-log", t.audit],
    ["dashboard", "/", t.bestSellers],
  ] as const;
  for (const width of [360, 390, 768, 1280])
    test(`overflow administration and screenshot evidence (${language}, ${width}px)`, async ({ page }) => {
      await demoSession(page, language);
      await page.setViewportSize({ width, height: 900 });
      await mkdir("evidence/phase-e", { recursive: true });
      for (const [name, path, title] of pages) {
        await page.goto(path);
        await page.getByRole("heading", { name: title, exact: true }).first().waitFor();
        if (name === "audit") await page.getByTestId("audit-list").waitFor();
        if (name === "staff") await page.getByRole("table").waitFor();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(
          width,
        );
        if (width === 390 || width === 1280)
          await page.screenshot({
            path: `evidence/phase-e/${name}-${language}-${width}.png`,
            fullPage: true,
            animations: "disabled",
          });
      }
    });
  for (const [name, path, title] of [
    ...pages,
    ["403", "/403", t.forbidden],
    ["404", "/missing-test-page", t.notFoundTitle],
  ] as const)
    test(`axe administration ${name} (${language})`, async ({ page }) => {
      await demoSession(page, language);
      await page.goto(path);
      await page.getByRole("heading", { name: title, exact: true }).first().waitFor();
      if (name === "audit") await page.getByTestId("audit-list").waitFor();
      if (name === "staff") await page.getByRole("table").waitFor();
      const scan = async () =>
        expect(
          (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze())
            .violations,
        ).toEqual([]);
      await scan();
      if (name === "audit" || name === "staff") {
        await page
          .getByRole("button", { name: name === "audit" ? t.auditDetails : t.createStaffLabel, exact: true })
          .first()
          .click();
        await page.getByRole("dialog").waitFor();
        await scan();
      }
    });
}
