import { api, type Page } from "./client";
import type { BulkProductAction, ProductDetail, ProductFilters, ProductInput, ProductRow } from "./catalog-types";

export async function listProducts(filters: ProductFilters): Promise<Page<ProductRow>> {
  return (await api.get<Page<ProductRow>>("/products", { params: filters })).data;
}

export async function getProduct(id: string): Promise<ProductDetail> {
  return (await api.get<ProductDetail>(`/products/${encodeURIComponent(id)}`)).data;
}

export async function createProduct(input: ProductInput): Promise<ProductDetail> {
  return (await api.post<ProductDetail>("/products", input)).data;
}

export async function updateProduct(id: string, input: ProductInput, rowVersion: string): Promise<ProductDetail> {
  return (await api.patch<ProductDetail>(`/products/${encodeURIComponent(id)}`, { ...input, rowVersion })).data;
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
