import type {
  MediaAsset, ProductDetail, ProductRow, StockMovement, TaxonomyRow, VariantInput,
} from "@/lib/api/catalog-types";
import type { Page } from "@/lib/api/client";
import { seedMedia, seedProducts, seedTaxonomy } from "./catalog-seed";
import { marketing, priceWithScheduledOffers } from "./marketing-store";

export type MediaRecord = MediaAsset & { contents?: Uint8Array<ArrayBuffer>; thumbnail?: Uint8Array<ArrayBuffer> };
export type TaxonomyKind = "categories" | "brands";

function seed() {
  const media: MediaRecord[] = seedMedia();
  return { media, products: seedProducts(media), taxonomy: seedTaxonomy(), movements: [] as StockMovement[] };
}

const memory = globalThis as typeof globalThis & { uppingMockCatalog?: ReturnType<typeof seed> };
export const db = memory.uppingMockCatalog ??= seed();

export function paginate<T>(rows: T[], params: URLSearchParams): Page<T> {
  const limit = Math.min(100, positiveInt(params.get("limit"), 24));
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const page = Math.min(pages, positiveInt(params.get("page"), 1));
  return { items: rows.slice((page - 1) * limit, page * limit), page, limit, total: rows.length, pages };
}

function positiveInt(value: string | null, fallback: number) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

export function isOnSale(variant: VariantInput, now = Date.now()) {
  return variant.salePrice !== null && (!variant.saleStartsAt || Date.parse(variant.saleStartsAt) <= now)
    && (!variant.saleEndsAt || Date.parse(variant.saleEndsAt) > now);
}

export function productRow(product: ProductDetail): ProductRow {
  const variants = product.variants.filter((variant) => variant.isActive);
  const now = Date.now();
  const prices = (variants.length ? variants : product.variants).map((variant) => {
    if (!product.isActive || product.archivedAt || !variant.isActive) return variant.price;
    const scheduled = priceWithScheduledOffers(variant.price, product, now);
    return isOnSale(variant, now) ? Math.min(variant.salePrice!, scheduled) : scheduled;
  });
  const onHand = variants.reduce((total, variant) => total + variant.onHand, 0);
  return {
    id: product.id, slug: product.slug, name: product.name,
    category: db.taxonomy.categories.find((category) => category.id === product.categoryId)?.name ?? { en: "", ar: "" },
    brand: db.taxonomy.brands.find((brand) => brand.id === product.brandId)?.name ?? { en: "", ar: "" },
    thumbnailUrl: product.images[0]?.thumbnailUrl ?? "",
    priceFrom: Math.min(...prices), priceTo: Math.max(...prices), onHand,
    stockStatus: onHand === 0 ? "out" : variants.some((variant) => variant.onHand <= variant.reorderLevel) ? "low" : "in",
    status: product.archivedAt ? "archived" : product.isActive ? "active" : "inactive",
    onOffer: variants.some((variant, index) => prices[index] < variant.price),
  };
}

export function taxonomyRow(item: TaxonomyRow, kind: TaxonomyKind): TaxonomyRow {
  return {
    ...item,
    productCount: db.products.filter((product) => kind === "categories" ? product.categoryId === item.id : product.brandId === item.id).length,
    thumbnailUrl: db.media.find((asset) => asset.id === item.mediaId)?.thumbnailUrl ?? "",
  };
}

export function mediaAsset(asset: MediaRecord): MediaAsset {
  const { id, name, url, thumbnailUrl, alt, bytes } = asset;
  return {
    id, name, url, thumbnailUrl, alt, bytes,
    usedIn: [
      ...db.products.filter((item) => item.images.some((image) => image.mediaId === id)).map((item) => ({ id: item.id, name: item.name, type: "products" as const })),
      ...db.taxonomy.categories.filter((item) => item.mediaId === id).map((item) => ({ id: item.id, name: item.name, type: "categories" as const })),
      ...db.taxonomy.brands.filter((item) => item.mediaId === id).map((item) => ({ id: item.id, name: item.name, type: "brands" as const })),
      ...marketing.banners.filter((item) => item.desktopMediaId === id || item.mobileMediaId === id).map((item) => ({ id: item.id, name: item.title, type: "banners" as const })),
    ],
  };
}
