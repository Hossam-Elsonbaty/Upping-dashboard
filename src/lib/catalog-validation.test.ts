import { describe, expect, it } from "vitest";
import { adjustmentSchema, imageMaxBytes, normalizeSearch, productSchema, slugify, validateImage, validImageSignature } from "./catalog-validation";
import { initialProduct, newVariant } from "@/components/catalog/product-form-fields";
import { seedMedia, seedProducts } from "./mock/catalog-seed";

function fixture() {
  return {
    ...initialProduct(),
    name: { en: "Balm", ar: "بلسم" },
    slug: "balm",
    categoryId: "Lips",
    brandId: "upping-studio",
    variants: [{ ...newVariant(true), label: { en: "10 g", ar: "10 جم" }, sku: "BALM-1", price: 120.25 }],
  };
}

describe("product form validation", () => {
  it("accepts the storefront-backed seeds and supplies a default variant for bundles", () => {
    const products = seedProducts(seedMedia());
    expect(products).toHaveLength(25);
    expect(products.every((product) => productSchema.safeParse(initialProduct(product)).success)).toBe(true);
    expect(products.at(-1)?.variants[0]?.isDefault).toBe(true);
  });

  it("requires both product names and at least one variant", () => {
    const invalid = productSchema.safeParse({ ...fixture(), name: { en: "", ar: "" }, variants: [] });
    expect(invalid.error?.issues.map(({ path }) => path.join("."))).toEqual(expect.arrayContaining(["name.en", "name.ar", "variants"]));
  });

  it("rejects invalid prices, discount price and sale end dates", () => {
    const product = fixture();
    const variant = product.variants[0];
    const errors = productSchema.safeParse({
      ...product,
      variants: [{ ...variant, price: 0, salePrice: 2, compareAtPrice: 2.003, saleStartsAt: "2026-12-06T12:00:00Z", saleEndsAt: "2026-12-06T10:00:00Z" }],
    }).error?.issues.map(({ path }) => path.join("."));
    expect(errors).toEqual(expect.arrayContaining(["variants.0.price", "variants.0.compareAtPrice", "variants.0.salePrice", "variants.0.saleEndsAt"]));
    expect(productSchema.safeParse(product).success).toBe(true);
  });

  it("requires one active default and disallows duplicate SKU and barcode values", () => {
    const product = fixture();
    const variant = { ...product.variants[0], isDefault: true, isActive: false, barcode: "1234" };
    const errors = productSchema.safeParse({
      ...product,
      variants: [variant, { ...variant, sku: "balm-1", isDefault: false }],
    }).error?.issues.map(({ path }) => path.join("."));
    expect(errors).toEqual(expect.arrayContaining(["variants", "variants.1.sku", "variants.1.barcode"]));
  });
});

describe("catalog rules", () => {
  it("normalizes Arabic spelling and spacing and generates hyphenated slugs", () => {
    expect(normalizeSearch("  أَحْمَرُ   اَلشَّفَــةِ ")).toBe("احمر الشفه");
    expect(slugify("  Crème & LIP Balm  ")).toBe("creme-lip-balm");
  });

  it("rejects empty reasons, zero and fractional stock adjustments", () => {
    const input = { variantId: "1", qtyDelta: 1, reason: "Counted" };
    expect(adjustmentSchema.safeParse(input).success).toBe(true);
    expect(adjustmentSchema.safeParse({ ...input, qtyDelta: -2 }).success).toBe(true);
    expect(adjustmentSchema.safeParse({ ...input, reason: "  " }).success).toBe(false);
    expect(adjustmentSchema.safeParse({ ...input, qtyDelta: 0 }).success).toBe(false);
    expect(adjustmentSchema.safeParse({ ...input, qtyDelta: 0.5 }).success).toBe(false);
  });

  it("checks image MIME, byte limits and file signatures", () => {
    expect(validateImage({ type: "image/png", size: imageMaxBytes })).toBeNull();
    expect(validateImage({ type: "image/png", size: imageMaxBytes + 1 })).toBe("imageSize");
    expect(validateImage({ type: "image/jpeg", size: 0 })).toBe("imageSize");
    expect(validateImage({ type: "image/svg+xml", size: 20 })).toBe("imageType");
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(validImageSignature(png, "image/png")).toBe(true);
    expect(validImageSignature(png, "image/webp")).toBe(false);
  });
});
