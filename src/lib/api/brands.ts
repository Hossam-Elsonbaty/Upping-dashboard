import { api, type Page } from "./client";
import type { TaxonomyInput, TaxonomyRow } from "./catalog-types";

export async function listBrands(params: { page: number; limit: number; q?: string }): Promise<Page<TaxonomyRow>> {
  return (await api.get<Page<TaxonomyRow>>("/brands", { params })).data;
}

export async function saveBrand(input: TaxonomyInput, id?: string): Promise<TaxonomyRow> {
  return (id
    ? await api.patch<TaxonomyRow>(`/brands/${encodeURIComponent(id)}`, input)
    : await api.post<TaxonomyRow>("/brands", input)).data;
}

export async function reorderBrand(id: string, direction: "up" | "down"): Promise<void> {
  await api.patch("/brands/reorder", { id, direction });
}
