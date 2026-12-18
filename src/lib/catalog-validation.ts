import { z } from "zod";
import { skinTypes } from "./api/catalog-types";

const nonEmpty = z.string().trim().min(1, "required");
export const bilingualSchema = z.object({ en: z.string(), ar: z.string() });
const requiredBilingual = z.object({ en: nonEmpty, ar: nonEmpty });
const slug = nonEmpty.max(150, "valueLimit").regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "invalidSlug");
const money = z.number().gt(0, "positive").multipleOf(0.01, "moneyPrecision");
const timestamp = z.iso.datetime({ offset: true }).nullable();

const variantSchema = z.object({
  id: z.string().optional(),
  label: requiredBilingual,
  sku: nonEmpty.max(100, "valueLimit"),
  barcode: z.string().trim().max(100, "valueLimit"),
  price: money,
  compareAtPrice: money.nullable(),
  salePrice: money.nullable(),
  saleStartsAt: timestamp,
  saleEndsAt: timestamp,
  reorderLevel: z.number().int("wholeNumber").min(0, "nonNegative"),
  isActive: z.boolean(),
  isDefault: z.boolean(),
}).superRefine((variant, issue) => {
  if (variant.salePrice !== null && variant.salePrice >= variant.price) {
    issue.addIssue({ code: "custom", path: ["salePrice"], message: "saleBelowPrice" });
  }
  if (variant.saleEndsAt && !variant.saleStartsAt) {
    issue.addIssue({ code: "custom", path: ["saleStartsAt"], message: "required" });
  }
  if (variant.saleStartsAt && variant.saleEndsAt && Date.parse(variant.saleEndsAt) <= Date.parse(variant.saleStartsAt)) {
    issue.addIssue({ code: "custom", path: ["saleEndsAt"], message: "endAfterStart" });
  }
});

export const productSchema = z.object({
  name: requiredBilingual,
  tagline: bilingualSchema,
  description: bilingualSchema,
  slug,
  categoryId: nonEmpty,
  brandId: nonEmpty,
  skinTypes: z.array(z.enum(skinTypes)),
  maxPerOrder: z.number().int("wholeNumber").min(1, "positive").max(1000, "valueLimit"),
  isActive: z.boolean(),
  variants: z.array(variantSchema).min(1, "oneVariant"),
  images: z.array(z.object({ mediaId: nonEmpty, url: nonEmpty, thumbnailUrl: nonEmpty, alt: bilingualSchema, sortOrder: z.number().int() })),
  ingredients: z.array(requiredBilingual),
  metaTitle: bilingualSchema,
  metaDescription: bilingualSchema,
}).superRefine((product, issue) => {
  const defaults = product.variants.filter((variant) => variant.isDefault);
  if (defaults.length !== 1 || !defaults[0].isActive) {
    issue.addIssue({ code: "custom", path: ["variants"], message: "oneDefault" });
  }
  for (const field of ["sku", "barcode"] as const) {
    const seen = new Set<string>();
    product.variants.forEach((variant, index) => {
      const value = variant[field].toLowerCase();
      if (value && seen.has(value)) issue.addIssue({ code: "custom", path: ["variants", index, field], message: "duplicateValue" });
      seen.add(value);
    });
  }
});

export const taxonomySchema = z.object({
  name: requiredBilingual, slug, mediaId: z.string(), isActive: z.boolean(),
});

export const adjustmentSchema = z.object({
  variantId: nonEmpty,
  qtyDelta: z.number().int("wholeNumber").refine((value) => value !== 0, "nonZero"),
  reason: nonEmpty.max(500, "valueLimit"),
});

export const bulkSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["activate", "archive"]), ids: z.array(nonEmpty).min(1) }),
  z.object({ action: z.literal("category"), ids: z.array(nonEmpty).min(1), categoryId: nonEmpty }),
  z.object({ action: z.literal("discount"), ids: z.array(nonEmpty).min(1), percent: z.number().min(1).max(99) }),
]);

export const imageMaxBytes = 5 * 1024 * 1024;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export function validateImage(file: Pick<File, "type" | "size">) {
  if (!imageTypes.some((type) => file.type === type)) return "imageType";
  if (file.size <= 0 || file.size > imageMaxBytes) return "imageSize";
  return null;
}

export function validImageSignature(bytes: Uint8Array, type: string) {
  const chars = (offset: number, count: number) => String.fromCharCode(...bytes.slice(offset, offset + count));
  if (type === "image/png") return bytes[0] === 137 && chars(1, 3) === "PNG" && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10;
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return type === "image/webp" && chars(0, 4) === "RIFF" && chars(8, 4) === "WEBP";
}

export function slugify(name: string) {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").toLowerCase().trim().replace(/\s+/g, " ");
}
