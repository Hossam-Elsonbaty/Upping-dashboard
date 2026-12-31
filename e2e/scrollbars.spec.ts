import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { demoSession } from "./session";

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

async function goldPixelsAtViewportEdges(page: Page) {
  const image = await page.screenshot({ scale: "css" });
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let goldPixels = 0;
  for (let y = 0; y < info.height; y++) {
    for (const edge of [0, info.width - 8]) {
      for (let x = edge; x < edge + 8; x++) {
        const offset = (y * info.width + x) * 3;
        if (data[offset] === 214 && data[offset + 1] === 193 && data[offset + 2] === 147) goldPixels++;
      }
    }
  }
  return goldPixels;
}

for (const locale of ["en", "ar"] as const) {
  test(`sidebar and page scrollbars show only during scrolling (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await demoSession(page, locale);
    await page.goto("/");
    const navigation = page.locator(".sidebar nav");
    await expect(navigation).toBeVisible();
    await expect(navigation).not.toHaveAttribute("data-scrolling", "true");
    await navigation.evaluate(element => { element.scrollTop = 150; });
    await expect(navigation).toHaveAttribute("data-scrolling", "true");
    await expect(navigation).not.toHaveAttribute("data-scrolling", "true");

    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(page.locator("html")).toHaveAttribute("data-scrolling", "true");
    expect(await goldPixelsAtViewportEdges(page)).toBeGreaterThan(20);
    await expect(page.locator("html")).not.toHaveAttribute("data-scrolling", "true");
    expect(await goldPixelsAtViewportEdges(page)).toBe(0);
  });
}
