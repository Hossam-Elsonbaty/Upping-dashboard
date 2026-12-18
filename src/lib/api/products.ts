import { liveAreas } from "../api-routing";
import { api, type Bilingual, type Page } from "./client";
import type { BulkProductAction, ProductDetail, ProductFilters, ProductInput, ProductRow } from "./catalog-types";

export async function listProducts(filters: ProductFilters): Promise<Page<ProductRow>> {
  return (await api.get<Page<ProductRow>>("/products", { params: filters })).data;
}

export const liveProducts = liveAreas().includes("products");

export interface StoreProductPrices {
  id: string;
  name: Bilingual;
  variants: { id: string; price: number }[];
}

export async function getStoreProduct(slug: string): Promise<StoreProductPrices> {
  return (await api.get<StoreProductPrices>("/products/" + encodeURIComponent(slug), {
    baseURL: "/api/store/v1",
    headers: { "Cache-Control": "no-cache" },
  })).data;
}

export async function getProduct(id: string): Promise<ProductDetail> {
  return (await api.get<ProductDetail>(`/products/${encodeURIComponent(id)}`)).data;
}

// The API persists sortOrder as supplied, even after a drag or removal.
function productBody(input: ProductInput) {
  return { ...input, images: input.images.map((image, sortOrder) => ({ ...image, sortOrder })) };
}

export async function createProduct(input: ProductInput): Promise<ProductDetail> {
  return (await api.post<ProductDetail>("/products", productBody(input))).data;
}

export async function updateProduct(id: string, input: ProductInput, rowVersion: string): Promise<ProductDetail> {
  return (await api.patch<ProductDetail>(`/products/${encodeURIComponent(id)}`, { ...productBody(input), rowVersion })).data;
}

export async function duplicateProduct(id: string): Promise<ProductDetail> {
  return (await api.post<ProductDetail>(`/products/${encodeURIComponent(id)}/duplicate`, {})).data;
}

export async function archiveProduct(id: string): Promise<void> {
  await api.post(`/products/${encodeURIComponent(id)}/archive`, {});
}

export async function bulkUpdateProducts(input: BulkProductAction): Promise<void> {
  await api.patch("/products/bulk", input);
}
