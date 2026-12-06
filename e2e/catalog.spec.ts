import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { ProductDetail } from "../src/lib/api/catalog-types";
import { messages } from "../src/lib/i18n";
import { demoSession, languages } from "./session";

for (const language of languages) {
  const t = (key: keyof typeof messages.en) => messages[language][key];
  for (const width of [390, 1280]) {
    test(`create, edit, duplicate and archive a product with two variants, sale and images (${language}, ${width}px)`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 950 });
      await demoSession(page, language);
      await page.goto("/products");
      await expect(page.getByRole("heading", { name: t("products"), exact: true })).toBeVisible();
      await page.getByRole("link", { name: t("addProduct"), exact: true }).click();
      await expect(page.getByRole("heading", { name: t("addProduct"), exact: true })).toBeVisible();
      const suffix = language + "-" + width;
      const englishName = "Playwright Balm " + suffix;
      const arabicName = "بلسم اختبار " + suffix;
      const name = language === "ar" ? arabicName : englishName;

      await page.getByLabel(t("productName") + " · " + t("english")).fill(englishName);
      await page.getByLabel(t("productName") + " · " + t("arabic")).fill(arabicName);
      await expect(page.getByRole("textbox", { name: t("slug"), exact: true })).toHaveValue("playwright-balm-" + suffix);
      await page.getByRole("combobox", { name: t("category"), exact: true }).selectOption("Lips");
      await page.getByRole("combobox", { name: t("brand"), exact: true }).selectOption("upping-studio");
      await page.getByRole("tab", { name: t("variants"), exact: true }).click();
      await page.getByRole("button", { name: t("addVariant"), exact: true }).click();
      for (let index = 1; index <= 2; index++) {
        const variant = page.getByRole("region", { name: t("variant") + " " + index });
        await variant.getByLabel(t("variantLabel") + " · " + t("english")).fill(index === 1 ? "10 g" : "20 g");
        await variant.getByLabel(t("variantLabel") + " · " + t("arabic")).fill(index === 1 ? "10 جم" : "20 جم");
        await variant.getByRole("textbox", { name: t("sku"), exact: true }).fill("PW-" + suffix + "-" + index);
        await variant.getByRole("spinbutton", { name: t("price"), exact: true }).fill(index === 1 ? "200" : "300");
        if (index === 1) {
          await variant.getByLabel(t("salePrice"), { exact: true }).fill("150");
          await variant.getByLabel(t("saleStartsAt"), { exact: true }).fill("2025-01-01T12:30");
          await variant.getByLabel(t("saleEndsAt"), { exact: true }).fill("2029-01-01T12:30");
        }
      }

      await page.getByRole("tab", { name: t("images"), exact: true }).click();
      await page.getByRole("button", { name: t("addImages"), exact: true }).click();
      const picker = page.getByRole("dialog", { name: t("pickMedia") });
      await picker.getByRole("button", { name: language === "ar" ? "لون للشفاه" : "Lip color", exact: true }).click();
      await picker.getByRole("button", { name: language === "ar" ? "العناية اليومية" : "Daily care", exact: true }).click();
      await picker.getByRole("button", { name: t("addSelected") }).click();
      await expect(page.getByText(t("mainImage"), { exact: true })).toBeVisible();
      await page.getByRole("tab", { name: t("ingredients"), exact: true }).click();
      await page.getByRole("button", { name: t("addIngredient"), exact: true }).click();
      await page.getByLabel(t("ingredient") + " · " + t("english")).fill("Shea butter");
      await page.getByLabel(t("ingredient") + " · " + t("arabic")).fill("زبدة الشيا");

      await page.getByRole("button", { name: t("saveProduct"), exact: true }).click();
      await expect(page).toHaveURL(/\/products$/);
      const search = page.getByRole("searchbox", { name: t("productSearch") });
      await search.fill(englishName);
      await expect(page).toHaveURL(/q=/);
      const product = page.getByRole("link", { name, exact: true });
      await expect(product).toBeVisible();
      const productId = (await product.getAttribute("href"))!.split("/").at(-1);
      const createdResponse = await page.request.get("/api/admin/v1/products/" + productId);
      expect(createdResponse.ok()).toBe(true);
      const created = await createdResponse.json();
      expect(created.variants).toHaveLength(2);
      expect(created.variants[0]).toMatchObject({ price: 200, salePrice: 150, saleStartsAt: "2025-01-01T10:30:00.000Z" });
      expect(created.images).toHaveLength(2);
      expect(created.ingredients).toEqual([{ en: "Shea butter", ar: "زبدة الشيا" }]);

      await product.click();
      const tagline = page.getByLabel(t("tagline") + " · " + t("english"));
      await tagline.fill("A new tagline");
      await page.getByRole("button", { name: t("saveProduct"), exact: true }).click();
      await expect.poll(async () => (await (await page.request.get("/api/admin/v1/products/" + productId)).json()).tagline.en).toBe("A new tagline");

      await page.getByRole("tab", { name: t("stock"), exact: true }).click();
      await page.getByRole("button", { name: t("adjustStock"), exact: true }).first().click();
      const adjustment = page.getByRole("dialog", { name: t("adjustStock") });
      await adjustment.getByRole("spinbutton", { name: t("stockChange"), exact: true }).fill("3");
      await adjustment.getByRole("button", { name: t("adjustStock"), exact: true }).click();
      await expect(adjustment.getByText(t("required"), { exact: true })).toBeVisible();
      await adjustment.getByRole("textbox", { name: t("reason"), exact: true }).fill("Opening balance");
      await adjustment.getByRole("button", { name: t("adjustStock"), exact: true }).click();
      await expect(adjustment).toBeHidden();
      await page.getByRole("button", { name: t("movements"), exact: true }).first().click();
      await expect(page.getByRole("cell", { name: "Opening balance" })).toBeVisible();

      await page.goto("/products");
      await page.getByRole("searchbox", { name: t("productSearch") }).fill(englishName);
      await expect(page.getByRole("table", { name: t("products"), exact: true }).getByRole("row")).toHaveCount(2);
      await page.getByRole("button", { name: t("rowActions") + " · " + name, exact: true }).click();
      await page.getByRole("menuitem", { name: t("duplicate"), exact: true }).click();
      const copyName = name + (language === "ar" ? " (نسخة)" : " (copy)");
      await expect(page.getByRole("link", { name: copyName, exact: true })).toBeVisible();

      await page.getByRole("button", { name: t("rowActions") + " · " + name, exact: true }).click();
      await page.getByRole("menuitem", { name: t("archive"), exact: true }).click();
      await page.getByRole("dialog", { name: t("archiveTitle") }).getByRole("button", { name: t("archive"), exact: true }).click();
      await expect(page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) })).toContainText(t("archived"));
    });
  }
}

test("filter, paginate, recover from an API error, search SKU and bulk-edit products", async ({ page }) => {
  await demoSession(page, "en");
  const matcher = "**/api/admin/v1/products?*";
  await page.route(matcher, (route) => route.continue({ headers: { ...route.request().headers(), "x-upping-mock-error": "1" } }), { times: 1 });
  await page.goto("/products");
  await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  const table = page.getByRole("table", { name: "Products" });
  await expect(table).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByRole("searchbox").fill("UP-025-1");
  await expect(table.getByRole("link", { name: "Everyday Glow Set" })).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(2);
  await table.getByRole("checkbox", { name: "Select product · Everyday Glow Set" }).check();
  await page.getByRole("button", { name: "Apply discount" }).click();
  const dialog = page.getByRole("dialog", { name: "Apply discount" });
  await dialog.getByLabel("Discount percentage").fill("15");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(table).toContainText("On offer");
  for (const action of ["Change category", "Archive", "Activate"]) {
    await table.getByRole("checkbox", { name: "Select product · Everyday Glow Set" }).check();
    await page.getByRole("button", { name: action, exact: true }).click();
    const bulk = page.getByRole("dialog", { name: action, exact: true });
    if (action === "Change category") await bulk.getByRole("combobox", { name: "Category" }).selectOption("Face");
    await bulk.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(bulk).toBeHidden();
    await expect(table).toContainText(action === "Change category" ? "Makeup" : action === "Archive" ? "Archived" : "Active");
  }
  await page.getByRole("searchbox").fill("missing-sku-e2e");
  await expect(page.getByText("No results", { exact: true })).toBeVisible();
});

for (const area of ["categories", "brands"] as const) {
  test(`create, reorder and deactivate a record in ${area}`, async ({ page }) => {
    const singular = area === "categories" ? "category" : "brand";
    const english = "Playwright " + singular;
    await demoSession(page, "en");
    await page.goto("/" + area);
    await page.getByRole("button", { name: "Add " + singular, exact: true }).click();
    await page.getByLabel("Name · English").fill(english);
    await page.getByLabel("Name · Arabic").fill("اختبار");
    await page.getByRole("button", { name: "Save changes" }).click();
    const row = page.getByRole("row").filter({ hasText: english });
    await expect(row).toBeVisible();
    const getRecord = async () => {
      const response = await page.request.get("/api/admin/v1/" + area + "?q=" + encodeURIComponent(english));
      return (await response.json()).items[0];
    };
    const original = await getRecord();
    await row.getByRole("button", { name: "Move up · " + english }).click();
    await expect.poll(async () => (await getRecord()).sortOrder).toBe(original.sortOrder - 1);
    await row.getByRole("button", { name: "Edit · " + english }).click();
    await page.getByRole("dialog").getByLabel("Active", { exact: true }).uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(row).toContainText("Inactive");
  });
}

test("media validates uploads, saves bilingual alt text, copies URLs and attaches multiple new images", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await demoSession(page, "en");
  await page.goto("/media");
  const input = page.locator('input[name="mediaFile"]');
  await input.setInputFiles({ name: "invalid.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByText("Choose a valid JPG, PNG, or WebP image.", { exact: true })).toBeVisible();
  const webp = readFileSync("public/images/thumb-125.webp");
  await input.setInputFiles({ name: "fixture.webp", mimeType: "image/webp", buffer: webp });
  await page.getByRole("button", { name: "Image details · fixture.webp" }).click();
  const details = page.getByRole("dialog", { name: "Image details" });
  await details.getByLabel("Alt text · English").fill("Test image");
  await details.getByLabel("Alt text · Arabic").fill("صورة اختبار");
  await details.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Test image" })).toBeVisible();
  await page.getByRole("button", { name: "Copy URL · fixture.webp" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/api\/admin\/v1\/media\/.+\/file$/);
  await expect(page.getByRole("button", { name: "Delete · 51.avif" })).toBeDisabled();
  expect((await page.request.delete("/api/admin/v1/media/1")).status()).toBe(409);
  await page.getByRole("button", { name: "Delete · fixture.webp" }).click();
  await page.getByRole("dialog", { name: "Delete image?" }).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Test image" })).toHaveCount(0);

  await page.goto("/products/1");
  await page.getByRole("tab", { name: "Images", exact: true }).click();
  await page.getByRole("button", { name: "Add images", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Choose from media library" });
  await picker.locator('input[name="mediaFile"]').setInputFiles([
    { name: "one.webp", mimeType: "image/webp", buffer: webp },
    { name: "two.webp", mimeType: "image/webp", buffer: webp },
  ]);
  await expect(picker.getByRole("button", { name: "one.webp", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(picker.getByRole("button", { name: "two.webp", exact: true })).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", { name: "Add selected", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Image 3", exact: true })).toBeVisible();
});

test("dirty product form confirms before leaving and keeps edits when cancelled", async ({ page }) => {
  await demoSession(page, "en");
  await page.goto("/products/1");
  const tagline = page.getByLabel("Tagline · English");
  await tagline.fill("Unsaved tagline");
  await page.getByRole("link", { name: "Cancel", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Discard unsaved changes?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(tagline).toHaveValue("Unsaved tagline");
  await page.getByRole("link", { name: "Cancel", exact: true }).click();
  await confirmation.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(/\/products$/);
  await page.getByRole("searchbox").fill("Velvet Lip Tint");
  await page.getByRole("link", { name: "Velvet Lip Tint", exact: true }).click();
  await tagline.fill("Unsaved after Back");
  await page.getByRole("link", { name: "Cancel", exact: true }).click();
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.evaluate(() => history.back());
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(/\/products\/1$/);
  await expect(tagline).toHaveValue("Unsaved after Back");
});

test("stock permissions are enforced and invalid adjustments leave stock unchanged", async ({ page }) => {
  await demoSession(page, "en", "editor");
  const editor = await page.request.post("/api/admin/v1/inventory/adjustments", { data: { variantId: "1-3-5-ml", qtyDelta: 1, reason: "Restricted" } });
  expect(editor.status()).toBe(403);
  await demoSession(page, "en", "warehouse");
  await page.goto("/products/1");
  await expect(page.getByRole("tab", { name: "Stock", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Save product" })).toHaveCount(0);
  const invalid = await page.request.post("/api/admin/v1/inventory/adjustments", { data: { variantId: "1-3-5-ml", qtyDelta: -10000, reason: "Count" } });
  expect(invalid.status()).toBe(409);
  expect(await invalid.json()).toMatchObject({ error: { code: "OUT_OF_STOCK" } });
});

test("catalog API rejects duplicate slugs, SKUs, barcodes and stale row versions", async ({ page }) => {
  await demoSession(page, "en");
  const base = "/api/admin/v1/products";
  const seed: ProductDetail = await (await page.request.get(base + "/1")).json();
  const duplicate = await page.request.post(base, {
    data: { ...seed, variants: seed.variants.map((variant) => ({ ...variant, id: undefined })) },
  });
  expect(duplicate.status()).toBe(422);
  expect(await duplicate.json()).toMatchObject({
    error: { code: "VALIDATION_ERROR", fields: { slug: "duplicateValue", "variants.0.sku": "duplicateValue", "variants.0.barcode": "duplicateValue" } },
  });
  const stale = await page.request.patch(base + "/1", { data: { ...seed, rowVersion: "stale" } });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ error: { code: "CONFLICT", fields: { rowVersion: "staleProduct" } } });
});
