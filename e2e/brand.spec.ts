import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { messages } from "../src/lib/i18n";
import { demoSession, languages } from "./session";

async function contrast(page: Page) {
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(results.violations, page.url()).toEqual([]);
}

for (const language of languages) {
  test("axe menu, toast and error states " + language, async ({ page }) => {
    await demoSession(page, language);
    const t = messages[language];
    await page.goto("/settings");
    await page.getByRole("button", {name:t.refreshStorefront}).click();
    await page.getByText(t.storeRefreshed, {exact:true}).first().waitFor();
    await contrast(page);
    await page.locator('header [aria-haspopup="menu"]').click();
    await page.getByRole("menu").waitFor();
    await contrast(page);
    for (const path of ["/reset-password", "/403", "/missing/unknown", "/settings/website-price-list", "/products/update"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await contrast(page);
    }
    await page.goto("/orders/UP-48219");
    await page.getByRole("button", {name:t.cancelOrder, exact:true}).click();
    await page.getByRole("dialog").waitFor();
    await contrast(page);
    await page.goto("/login");
    await page.route("**/auth/login", route => route.fulfill({status:401,json:{error:{code:"INVALID_LOGIN"}}}));
    await page.locator('[name=email]').fill("demo@example.com");
    await page.locator('[name=password]').fill("test-password");
    await page.locator("form button[type=submit], form button:not([type])").last().click();
    await page.getByRole("alert").filter({hasText:t.invalidLogin}).waitFor();
    await contrast(page);
  });

  test("axe import preview and bulk warnings " + language, async ({ page }) => {
    await demoSession(page, language);
    const issue = { row:2, column:"price", severity:"warning", code:"BELOW_COST", messageEn:"Below cost", messageAr:"أقل من التكلفة" };
    await page.route("**/products/import/preview", route => route.fulfill({json:{
      sessionId:"sample", totals:{rows:1,toCreate:1,withErrors:0}, sample:[], brandsToCreate:[],
      unknownColumns:[], issueCounts:{BELOW_COST:1}
    }}));
    await page.route("**/import/sample/issues**", route => route.fulfill({json:{items:[issue],total:1,page:1,pages:1,limit:20}}));
    await page.goto("/products/import");
    const input = page.locator("input[type=file]");
    await input.waitFor({state:"attached"});
    await contrast(page);
    await input.setInputFiles({name:"sample.xlsx",mimeType:"application/octet-stream",buffer:Buffer.from("fixture")});
    await page.getByText(/BELOW_COST/).first().waitFor();
    await contrast(page);
    await page.getByRole("button", { name: language === "en" ? "Continue" : "متابعة", exact:true }).click();
    await contrast(page);
    await page.route("**/import/sample/apply", route => route.fulfill({json:{jobId:"sample",created:1,skipped:0,errors:0}}));
    await page.getByRole("button", { name: language === "en" ? "Confirm and apply" : "تأكيد وتطبيق" }).click();
    await page.getByRole("heading", { name: language === "en" ? "Result" : "النتيجة", exact:true }).waitFor();
    await contrast(page);
    const label = {en:"Sample",ar:"عينة"};
    await page.route("**/products/bulk?**", route => route.fulfill({json:{
      items:[{variantId:"sample",productId:"sample",sku:"DEMO",nameAr:label.ar,nameEn:label.en,
        brand:label,category:label,quantity:4,price:100,costPrice:60,tiers:{},rowVersion:"1"}],
      page:1,pages:1,limit:100,total:1,websitePriceList:"public"
    }}));
    await page.goto("/products/bulk-edit");
    await page.locator("[data-grid-field]").filter({visible:true}).first().waitFor();
    await page.locator('input[value="100"]').fill("20");
    await page.locator("th .text-warning").first().waitFor();
    await contrast(page);
  });

  test("print uses configured store logo " + language, async ({page}) => {
    await demoSession(page, language);
    await page.route("**/orders/*/invoice", async route => {
      const response = await route.fetch();
      const json = await response.json();
      json.store.printLogoUrl = "https://example.com/print-logo.png";
      await route.fulfill({response,json});
    });
    await page.emulateMedia({media:"print"});
    for (const kind of ["invoice","packing"]) {
      await page.goto("/orders/print?kind=" + kind + "&ids=" + (language === "en" ? "UP-48219" : "UP-48218"));
      const doc = page.locator("article[lang]");
      await expect(doc).toHaveAttribute("lang",language);
      await expect(doc.getByRole("img", { name: "Upping" })).toHaveAttribute("src","https://example.com/print-logo.png");
      await expect(doc).toHaveCSS("color","rgb(0, 0, 0)");
      await contrast(page);
    }
  });
}
