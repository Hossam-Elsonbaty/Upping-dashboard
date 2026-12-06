import type { Bilingual } from "@/lib/api/client";
import type { MediaAsset, ProductDetail, SkinType, TaxonomyRow } from "@/lib/api/catalog-types";
import { slugify } from "@/lib/catalog-validation";
import { brands, products } from "./storefront/products";

const text = (en = "", ar = ""): Bilingual => ({ en, ar });

const images = [
  ["51.avif", "Lip color", "لون للشفاه", 69195],
  ["LTWHITEOCT0339.webp", "Beauty essentials", "مستلزمات التجميل", 33626],
  ["125.webp", "Skincare collection", "مجموعة العناية بالبشرة", 87818],
  ["78.webp", "Daily care", "العناية اليومية", 81808],
  ["scalp-hair-set-fiberhance.webp", "Scalp and hair set", "مجموعة فروة الرأس والشعر", 118518],
] as const;

export function seedMedia(): MediaAsset[] {
  return images.map(([file, en, ar, bytes], index) => ({
    id: String(index + 1), name: file, url: "/images/" + file, thumbnailUrl: "/images/thumb-" + file,
    alt: text(en, ar), bytes, usedIn: [],
  }));
}

const categories = [
  ["Skincare", "Skincare", "العناية بالبشرة", "3"],
  ["Face", "Makeup", "المكياج", "2"],
  ["Eyes", "Eyes", "العيون", "2"],
  ["Lips", "Lips", "الشفاه", "1"],
  ["hair-care", "Hair Care", "العناية بالشعر", "5"],
  ["body-care", "Body Care", "العناية بالجسم", "4"],
  ["fragrance", "Fragrance", "العطور", ""],
  ["bundles-kits", "Bundles & Kits", "الباقات والمجموعات", "5"],
];

const brandArabic = [
  "أبينغ ستوديو", "فيلور", "بلوم لاب", "أورا أتيليه", "روز ووتر لاب", "مالو بيوتي",
  "لوميير", "سوفت ريتشوال", "كيندرد سكين", "بيتال آند كو", "صنداي ميوز",
];

export function seedTaxonomy(): Record<"categories" | "brands", TaxonomyRow[]> {
  return {
    categories: categories.map(([id, en, ar, mediaId], sortOrder) => ({
      id, slug: id.toLowerCase(), name: text(en, ar), mediaId, isActive: true, sortOrder, productCount: 0, thumbnailUrl: "",
    })),
    brands: brands.map((name, sortOrder) => ({
      id: slugify(name), slug: slugify(name), name: text(name, brandArabic[sortOrder]), mediaId: "",
      isActive: true, sortOrder, productCount: 0, thumbnailUrl: "",
    })),
  };
}

const arabicIngredients: Record<string, string> = {
  "Jojoba oil": "زيت الجوجوبا", "Vitamin E": "فيتامين هـ", "Shea butter": "زبدة الشيا",
  "Rosehip oil": "زيت ثمر الورد", "Hyaluronic acid": "حمض الهيالورونيك", "Plant wax": "شمع نباتي",
  Niacinamide: "نياسيناميد", Ceramides: "سيراميدات", "Mineral pigments": "أصباغ معدنية",
  "Rose water": "ماء الورد", Panthenol: "بانثينول", Peptides: "ببتيدات", "Rice wax": "شمع الأرز",
  "Berry oil": "زيت التوت", Aloe: "الصبار", Caffeine: "كافيين", Squalane: "سكوالان",
  "Oat extract": "خلاصة الشوفان", "Coconut oil": "زيت جوز الهند",
};

export function seedProducts(media: MediaAsset[]): ProductDetail[] {
  return products.map((product, index) => {
    const sizes = product.sizes.length > 0 ? product.sizes : [
      { id: "standard", label_en: "Standard", label_ar: "قياسي", price: product.price, inStock: true },
    ];
    return {
      id: product.id, slug: product.slug, name: text(product.name_en, product.name_ar),
      tagline: text(product.tagline_en, product.tagline_ar), description: text(product.description_en, product.description_ar),
      categoryId: product.id === "25" ? "bundles-kits" : product.category, brandId: slugify(product.brand),
      skinTypes: product.skinTypes.map((type) => type.toLowerCase() as SkinType),
      isActive: index !== 21 && index !== 23, maxPerOrder: 3,
      archivedAt: index === 23 ? product.createdAt : null, createdAt: product.createdAt, rowVersion: "1",
      variants: sizes.map((size, position) => {
        const price = size.compareAtPrice ?? size.price;
        const onHand = index % 9 === 6 ? 0 : index % 5 === 3 ? 3 : 22 + (index * 9 + position * 3) % 42;
        const batchNo = "UP-B" + String(index + 1).padStart(3, "0") + (position + 1);
        return {
          id: product.id + "-" + size.id, label: text(size.label_en, size.label_ar),
          sku: "UP-" + String(index + 1).padStart(3, "0") + "-" + (position + 1),
          barcode: "6223000" + String((index + 1) * 10 + position).padStart(6, "0"),
          price, compareAtPrice: size.compareAtPrice ?? null, salePrice: price > size.price ? size.price : null,
          saleStartsAt: null, saleEndsAt: null, reorderLevel: 5, isActive: true, isDefault: position === 0,
          onHand, batches: onHand ? [{ batchNo, expiryDate: "2028-07-01", quantityRemaining: onHand }] : [],
        };
      }),
      images: product.images.flatMap((url, sortOrder) => {
        const asset = media.find((item) => item.url === url);
        return asset ? [{ mediaId: asset.id, url, thumbnailUrl: asset.thumbnailUrl, alt: text(product.name_en, product.name_ar), sortOrder }] : [];
      }),
      ingredients: product.ingredients.map((en) => text(en, arabicIngredients[en] ?? "")),
      metaTitle: text(product.name_en, product.name_ar),
      metaDescription: text(product.description_en, product.description_ar),
    };
  });
}
