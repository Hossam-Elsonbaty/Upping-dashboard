import { capture } from "./capture";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { messages, formatCurrency } from "../src/lib/i18n";
import type { ProductDetail } from "../src/lib/api/catalog-types";
import type { StoreProductPrices } from "../src/lib/api/products";
import { randomUUID } from "node:crypto";

const t = messages.en;
const cookie = "__Host-upping-staff";
const admin = "/api/admin/v1";
const owner = {
  email: process.env.UPPING_OWNER_EMAIL || "owner@upping.test",
  password: process.env.UPPING_OWNER_PASSWORD || "",
};
const suffix = () => randomUUID().slice(0, 8);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true }).click();
const response = (page: Page, path: string, method = "POST") =>
  page.waitForResponse(r => new URL(r.url()).pathname === admin + path && r.request().method() === method);

test.beforeEach(async ({ page, baseURL }) => {
  if (!owner.password) throw new Error("Set UPPING_OWNER_PASSWORD for the isolated seeded API");
  await page.context().addCookies([{ name: "upping_admin_locale", value: "en", url: baseURL! }]);
});

test.describe("Signed-out login", () => {
test.use({ storageState: { cookies: [], origins: [] } });
test("Staff login, /me permissions, HttpOnly session, live routes and logout", async ({ page, baseURL }) => {
  await page.goto("/products");
  await expect(page).toHaveURL(/login\?returnTo=/);
  await capture(page, "login");
  await page.locator('[name="email"]').fill("unknown-" + suffix() + "@upping.test");
  await page.locator('[name="password"]').fill("incorrect");
  const rejected = response(page, "/auth/login");
  await button(page, t.signIn).click();
  expect((await rejected).status()).toBe(401);
  await expect(page.locator("form").getByRole("alert")).toHaveText(t.invalidLogin);
  await page.locator('[name="email"]').fill(owner.email);
  await page.locator('[name="password"]').fill(owner.password);
  const login = response(page, "/auth/login");
  const me = response(page, "/auth/me", "GET");
  await button(page, t.signIn).click();
  const signedIn = await login;
  expect(signedIn.status()).toBe(200);
  const identity = await signedIn.json();
  expect(Object.keys(identity).sort()).toEqual(["email", "id", "name", "permissions", "role"]);
  expect(identity.permissions).toEqual(expect.arrayContaining(["catalog.write", "inventory.adjust", "offers.manage"]));
  expect(await (await me).json()).toEqual(identity);
  await expect(page.getByRole("heading", { name: t.products })).toBeVisible();
  const staff = (await page.context().cookies()).find(c => c.name === cookie);
  expect(staff?.httpOnly).toBe(true);
  expect(staff?.secure).toBe(true);
  expect(staff?.sameSite).toBe("Lax");
  expect(staff?.path).toBe("/");
  const readable = await page.evaluate(() => [document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join(" "));
  expect(readable.includes(cookie) || readable.includes(staff!.value)).toBe(false);
  for (const area of ["orders", "customers", "reviews", "newsletter", "settings", "staff", "audit", "dashboard/summary"]) {
    expect((await page.request.get(admin + "/" + area)).status(), area).toBe(200);
  }
  const denied = await page.request.post(admin + "/auth/logout", { data: {}, headers: { Origin: "https://different.example" } });
  expect(denied.status()).toBe(403);
  expect((await denied.json()).error.code).toBe("FORBIDDEN");
  expect((await page.request.get(admin + "/auth/me")).status()).toBe(200);
  const out = await page.request.post(admin + "/auth/logout", { data: {}, headers: { Origin: baseURL! } });
  expect(out.status()).toBe(204);
  for (const path of ["/auth/me", "/orders"]) expect((await page.request.get(admin + path)).status()).toBe(401);
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  const expired = page.getByRole("dialog", { name: t.sessionExpired });
  await expect(expired).toBeVisible();
  await expired.getByRole("button", { name: t.signIn }).click();
  await expect(page).toHaveURL(/login\?returnTo=%2Fproducts/);
});
});

test.describe("Seeded API", () => {
  let session: Awaited<ReturnType<BrowserContext["cookies"]>>;
  test.beforeAll(async ({ request }) => {
    const result = await request.get(admin + "/auth/me");
    expect(result.status()).toBe(200);
    session = (await request.storageState()).cookies.filter(c => c.name === cookie && c.httpOnly);
    expect(session.length).toBe(1);
  });
  test.beforeEach(async ({ page }) => {
    await page.context().addCookies(session);
  });

  test("Reject corrupt media and show the server validation inline", async ({ page }) => {
    await page.goto("/media");
    const upload = response(page, "/media");
    await page.locator('input[type=file]').first().setInputFiles({
      name: "corrupt.png", mimeType: "image/png", buffer: Buffer.from("invalid image"),
    });
    expect((await upload).status()).toBe(422);
    await expect(page.getByRole("alert").filter({ hasText: t.imageDecode })).toBeVisible();
  });

  test("Create a linked two-image banner and move it up", async ({ page }) => {
    const name = "Daily essentials " + suffix();
    await page.goto("/banners/new");
    await page.locator('[name="title.en"]').fill(name);
    await page.locator('[name="title.ar"]').fill("أساسيات العناية اليومية");
    await page.locator('[name="alt.en"]').fill("Daily care");
    await page.locator('[name="alt.ar"]').fill("عناية يومية");
    await page.getByLabel(t.linkType, { exact: true }).selectOption("category");
    await page.getByRole("combobox", { name: t.category, exact: true }).selectOption("skin-care");
    for (const [index, slot] of [t.desktopImage, t.mobileImage].entries()) {
      await button(page, t.chooseImage + " · " + slot).click();
      const picker = page.getByRole("dialog");
      await picker.locator("button[aria-pressed]").nth(index).click();
      await picker.getByRole("button", { name: t.chooseImage, exact: true }).click();
    }
    await capture(page, "banner-editor");
    const created = response(page, "/banners");
    await button(page, t.save).click();
    const saved = await created;
    expect(saved.status()).toBe(201);
    const banner = await saved.json();
    expect(banner.linkTarget).toBe("skin-care");
    expect(banner.desktopMediaId).not.toBe(banner.mobileMediaId);
    const moved = response(page, "/banners/reorder", "PATCH");
    await button(page, t.moveUp + " · " + name).click();
    expect((await moved).status()).toBe(204);
    expect((await (await page.request.get(admin + "/banners/" + banner.id)).json()).sortOrder).toBe(banner.sortOrder - 1);
    await page.goto("/banners");
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
    await capture(page, "banners");
  });

  test("Create a promo, map a duplicate code to its field and read usage", async ({ page }) => {
    const code = "GLOW" + suffix().toUpperCase();
    await page.goto("/promo-codes");
    await button(page, t.addPromo).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('[name="code"]').fill("UPPING10");
    await dialog.locator('[name="value"]').fill("15");
    const invalid = response(page, "/promo-codes");
    await dialog.getByRole("button", { name: t.save, exact: true }).click();
    expect((await invalid).status()).toBe(422);
    await expect(dialog.getByText(t.duplicateValue)).toBeVisible();
    await dialog.locator('[name="code"]').fill(code);
    const save = response(page, "/promo-codes");
    await dialog.getByRole("button", { name: t.save, exact: true }).click();
    const saved = await save;
    expect(saved.status()).toBe(201);
    const promo = await saved.json();
    expect(promo).toMatchObject({ code, usedCount: 0, value: 15 });
    await expect(dialog).toBeHidden();
    await expect(page.getByText(code, { exact: true })).toBeVisible();
    await capture(page, "promo-codes");
    const usage = response(page, "/promo-codes/" + promo.id + "/usage", "GET");
    await button(page, t.viewUsage + " · " + code).click();
    expect(await (await usage).json()).toMatchObject({ items: [], pages: 1, limit: 10 });
  });


  test("Two variants, uploaded images, stock, sale and offer wizard match the store through end", async ({ page }) => {
    test.setTimeout(240000);
    const id = suffix();
    const name = "Jasmine Cleanser " + id;
    const offerName = "Jasmine collection " + id;
    await page.goto("/products/new");
    await page.locator('[name="name.en"]').fill(name);
    await page.locator('[name="name.ar"]').fill("غسول الياسمين " + id);
    await page.locator('[name="categoryId"]').selectOption({ index: 1 });
    await page.locator('[name="brandId"]').selectOption({ index: 1 });
    await tab(page, t.variants);
    await button(page, t.addVariant).click();
    for (const index of [0, 1]) {
      const field = (key: string) => page.locator(`[name="variants.${index}.${key}"]`);
      await field("label.en").fill(index ? "100 ml" : "50 ml");
      await field("label.ar").fill(index ? "100 مل" : "50 مل");
      await field("sku").fill(index ? "JAS-" + id + "-100" : "UP-001-50");
      await field("price").fill(index ? "300" : "200.50");
    }
    await tab(page, t.images);
    await button(page, t.addImages).click();
    const picker = page.getByRole("dialog");
    await picker.locator('input[type=file]').setInputFiles(["public/images/125.webp", "public/images/78.webp"]);
    await expect(picker.locator('button[aria-pressed=true]')).toHaveCount(2);
    await picker.getByRole("button", { name: t.addSelected }).click();
    const duplicate = response(page, "/products");
    await button(page, t.saveProduct).click();
    expect((await duplicate).status()).toBe(422);
    const sku = page.locator('[name="variants.0.sku"]');
    await expect(sku).toHaveAttribute("aria-invalid", "true");
    await sku.fill("JAS-" + id + "-50");
    const created = response(page, "/products");
    await button(page, t.saveProduct).click();
    const saved = await created;
    expect(saved.status()).toBe(201);
    const product: ProductDetail = await saved.json();
    expect(product.variants).toHaveLength(2);
    expect(new Set(product.images.map(i => i.mediaId)).size).toBe(2);
    for (const image of product.images) {
      expect(image.url).toBe(admin + "/media/" + image.mediaId + "/file");
      expect((await page.request.get(image.thumbnailUrl)).headers()["content-type"]).toBe("image/webp");
    }
    await expect(page).toHaveURL(/\/products$/);
    await page.goto("/products/" + product.id);
    await expect(page.locator('[name="name.en"]')).toHaveValue(name);
    await capture(page, "product-form");
    await tab(page, t.images);
    await expect(page.getByText(t.mainImage)).toBeVisible();
    await capture(page, "images");
    await tab(page, t.stock);
    await button(page, t.adjustStock).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('[name="qtyDelta"]').fill("-1");
    await dialog.locator('[name="reason"]').fill("Opening balance");
    await dialog.getByRole("button", { name: t.adjustStock }).click();
    await expect(dialog.getByText(t.adjustmentExceeds)).toBeVisible();
    await dialog.locator('[name="qtyDelta"]').fill("12");
    const stock = response(page, "/inventory/adjustments");
    await dialog.getByRole("button", { name: t.adjustStock }).click();
    expect(await (await stock).json()).toMatchObject({ onHand: 12 });
    await expect(dialog).toBeHidden();
    await button(page, t.movements).first().click();
    await expect(page.getByRole("cell", { name: "Opening balance" })).toBeVisible();
    await capture(page, "stock");
    await tab(page, t.variants);
    await page.locator('[name="variants.0.salePrice"]').fill("175.25");
    const patch = response(page, "/products/" + product.id, "PATCH");
    await button(page, t.saveProduct).click();
    expect((await patch).status()).toBe(200);
    const store = async (): Promise<StoreProductPrices> => {
      const result = await page.request.get("/api/store/v1/products/" + product.slug);
      expect(result.status()).toBe(200);
      return result.json();
    };
    const verify = async (expected: number[]) => {
      const published = await store();
      expect(published.id).toBe(product.id);
      expect(published.variants).toHaveLength(2);
      for (const [i, variant] of product.variants.entries()) {
        const price = published.variants.find(v => v.id === variant.id)!.price;
        expect(price).toBe(expected[i]);
        const panel = page.getByRole("region", { name: t.variant + " " + (i + 1) });
        await expect(panel.getByText(t.storePrice, { exact: false })).toContainText(formatCurrency(price, "en", 2));
      }
    };
    await verify([175.25, 300]);
    await page.goto("/offers/new");
    await page.getByLabel(t.offerName + " · " + t.english).fill(offerName);
    await page.getByLabel(t.offerName + " · " + t.arabic).fill("عرض الياسمين");
    await page.getByRole("spinbutton", { name: t.discountValue, exact: true }).fill("25");
    const next = button(page, t.nextStep);
    await next.click();
    await page.getByRole("searchbox", { name: t.targetSearch }).fill(name);
    await button(page, name).click();
    await next.click();
    const year = new Date().getFullYear();
    await page.getByLabel(t.startsAt).fill(`${year - 1}-01-01T09:00`);
    await page.getByLabel(t.endsAt).fill(`${year + 1}-12-31T09:00`);
    const preview = response(page, "/offers/preview");
    await next.click();
    const rows: { variantId: string; newPrice: number; oldPrice: number }[] = (await (await preview).json()).items;
    expect(rows).toHaveLength(2);
    const before = await store();
    const prices = product.variants.map(v => rows.find(r => r.variantId === v.id)!.newPrice);
    expect(prices).toEqual([150.38, 225]);
    for (const row of rows) {
      expect(row.oldPrice).toBe(before.variants.find(v => v.id === row.variantId)!.price);
      await expect(page.getByRole("cell", { name: formatCurrency(row.newPrice, "en", 2), exact: true })).toBeVisible();
    }
    await capture(page, "offer-preview");
    const offer = response(page, "/offers");
    await button(page, t.saveOffer).click();
    const published = await (await offer).json();
    expect(published.status).toBe("active");
    await expect(page).toHaveURL(/\/offers$/);
    await expect(page.getByText(offerName, { exact: true })).toBeVisible();
    await capture(page, "offers");
    await page.goto("/products/" + product.id);
    await tab(page, t.variants);
    await verify(prices);
    await capture(page, "variants");
    await page.goto("/offers");
    await button(page, t.endNow + " · " + offerName).click();
    const ended = response(page, "/offers/" + published.id + "/end");
    await dialog.getByRole("button", { name: t.endNow }).click();
    expect((await (await ended).json()).status).toBe("ended");
    await page.goto("/products/" + product.id);
    await tab(page, t.variants);
    await verify([175.25, 300]);
  });


  test("Create categories, brands and an announcement and load the live catalog", async ({ page }) => {
    test.setTimeout(210000);
    for (const [path, add, title, arabic] of [
      ["categories", t.addCategory, "Night Care", "العناية الليلية"],
      ["brands", t.addBrand, "Lotus", "لوتس"],
      ["announcements", t.addAnnouncement, "Discover the new collection", "اكتشفي المجموعة الجديدة"],
    ] as const) {
      await page.goto("/" + path);
      await button(page, add).first().click();
      const dialog = page.getByRole("dialog");
      const key = path === "announcements" ? "text" : "name";
      const name = title + " " + suffix();
      await dialog.locator(`[name="${key}.en"]`).fill(name);
      await dialog.locator(`[name="${key}.ar"]`).fill(arabic);
      const create = response(page, "/" + path);
      await dialog.getByRole("button", { name: t.save, exact: true }).click();
      const saved = await create;
      expect(saved.status()).toBe(201);
      expect((await saved.json())[key]).toEqual({ en: name, ar: arabic });
      await expect(dialog).toBeHidden();
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
      await capture(page, path);
    }
    await page.goto("/profile");
    await expect(page.getByText(owner.email, { exact: true }).first()).toBeVisible();
    await capture(page, "profile");
    await page.goto("/products");
    await expect(page.getByRole("table").getByRole("row").nth(1)).toBeVisible();
    await capture(page, "products");
    await page.goto("/media");
    await expect(page.getByRole("list", { name: t.media }).getByRole("listitem").first()).toBeVisible();
    await capture(page, "media");
  });

});
