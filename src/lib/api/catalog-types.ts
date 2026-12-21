import type { Bilingual } from "./client";

export const skinTypes = ["dry", "oily", "combination", "sensitive"] as const;
export type SkinType = typeof skinTypes[number];

export interface VariantInput {
  id?: string;
  label: Bilingual;
  sku: string;
  barcode: string;
  price: number;
  compareAtPrice: number | null;
  salePrice: number | null;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  reorderLevel: number;
  isActive: boolean;
  isDefault: boolean;
}

export interface ProductImage {
  mediaId: string;
  url: string;
  thumbnailUrl: string;
  alt: Bilingual;
  sortOrder: number;
}

export interface ProductInput {
  name: Bilingual;
  tagline: Bilingual;
  description: Bilingual;
  slug: string;
  categoryId: string;
  brandId: string;
  skinTypes: SkinType[];
  maxPerOrder: number;
  isActive: boolean;
  variants: VariantInput[];
  images: ProductImage[];
  ingredients: Bilingual[];
  metaTitle: Bilingual;
  metaDescription: Bilingual;
}

export interface ProductDetail extends Omit<ProductInput, "variants"> {
  id: string;
  variants: (VariantInput & { id: string; onHand: number; batches?: StockBatch[] })[];
  archivedAt: string | null;
  createdAt: string;
  rowVersion: string;
}

export type ProductStatus = "active" | "inactive" | "archived";
export type StockStatus = "in" | "low" | "out";

export interface ProductRow {
  sellOnline?: boolean;
  missing?: string[];
  readyToPublish?: boolean;
  id: string;
  slug: string;
  name: Bilingual;
  category: Bilingual;
  brand: Bilingual;
  thumbnailUrl: string;
  priceFrom: number;
  priceTo: number;
  onHand: number;
  stockStatus: StockStatus;
  status: ProductStatus;
  onOffer: boolean;
}

export interface ProductFilters {
  sellOnline?: boolean;
  missing?: string;
  page: number;
  limit: number;
  q?: string;
  categoryId?: string;
  brandId?: string;
  status?: ProductStatus;
  stock?: StockStatus;
  onOffer?: boolean;
  sort?: "newest" | "name" | "price_asc" | "price_desc" | "stock_asc";
}

export type BulkProductAction =
  | { action: "activate" | "archive"; ids: string[] }
  | { action: "category"; ids: string[]; categoryId: string }
  | { action: "discount"; ids: string[]; percent: number };

export interface TaxonomyInput {
  name: Bilingual;
  slug: string;
  mediaId: string;
  isActive: boolean;
}

export interface TaxonomyRow extends TaxonomyInput {
  id: string;
  sortOrder: number;
  productCount: number;
  thumbnailUrl: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  thumbnailUrl: string;
  alt: Bilingual;
  bytes: number;
  usedIn: { id: string; type: "products" | "categories" | "brands" | "banners"; name: Bilingual }[];
}

export interface StockBatch { batchNo: string; expiryDate: string; quantityRemaining: number }
export interface StockAdjustment { variantId: string; qtyDelta: number; reason: string }
export interface StockMovement extends StockAdjustment {
  id: string;
  location: "Main";
  type: "adjustment" | "sale_return";
  occurredAt: string;
  createdBy: string;
  onHand: number;
}
