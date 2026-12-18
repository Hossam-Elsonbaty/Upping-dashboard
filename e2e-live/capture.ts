import { expect, type Page } from "@playwright/test";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export async function capture(page: Page, name: string) {
  if (process.env.UPPING_SCREENSHOTS !== "1") return;
  await page.mouse.move(0, 0);
  await expect(page.locator('li[data-swipe-direction][data-state="open"]')).toHaveCount(0);
  for (const locale of ["ar", "en"] as const) {
    await button(page, locale.toUpperCase()).first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.evaluate(async () => {
        window.scrollTo(0, 0);
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, img => {
          img.loading = "eager";
          return img.decode();
        }));
      });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({ path: `evidence/live/${name}-${locale}-${width}.png`, fullPage: true, animations: "disabled" });
    }
  }
}

