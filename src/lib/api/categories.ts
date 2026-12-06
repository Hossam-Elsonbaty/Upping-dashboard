import { api, type Page } from "./client";
import type { TaxonomyInput, TaxonomyRow } from "./catalog-types";

export async function listCategories(params: { page: number; limit: number; q?: string }): Promise<Page<TaxonomyRow>> {
  return (await api.get<Page<TaxonomyRow>>("/categories", { params })).data;
}

export async function saveCategory(input: TaxonomyInput, id?: string): Promise<TaxonomyRow> {
  return (id
    ? await api.patch<TaxonomyRow>(`/categories/${encodeURIComponent(id)}`, input)
    : await api.post<TaxonomyRow>("/categories", input)).data;
}

export async function reorderCategory(id: string, direction: "up" | "down"): Promise<void> {
  await api.patch("/categories/reorder", { id, direction });
}
