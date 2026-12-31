import { api, type Page } from "./client";
import type { components } from "../admin.generated";
type S = components["schemas"];
export type GridRow = S["GridRow"];
export type GridPage = S["GridPage"];
export type ImportPreview = S["ImportPreview"];
export type UpdatePreview = S["UpdatePreview"];
export type Issue = S["ImportIssue"];
export type PlanRow = S["UpdatePlanRow"];
export type Result = S["ImportResult"];
export type WebsiteSettings = S["WebsiteListSettings"];
export type WebsitePreview = S["WebsitePreview"];
export type GridResult = S["GridEditResult"];
// The PATCH endpoint accepts BulkChange, while the generated schema describes its internal mutation.
export type GridChange = { variantId: string; rowVersion: string; nameAr?: string; nameEn?: string; costPrice?: number; price?: number; tiers?: Record<string, number | null> };
export type Filters = { search?: string; category?: string; brand?: string; sellOnline?: boolean; missing?: string; page?: number; limit?: number };
export async function downloadFile(path: string, params: Record<string, unknown>, fallback: string) {
  const response = await api.get<Blob>(path, { params, responseType: "blob", timeout: 120000 });
  const disposition = response.headers["content-disposition"] as string | undefined;
  const filename = disposition?.match(/filename="?([^";]+)"?/i)?.[1]?.replace(/[\\/]/g, "_") || fallback;
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function uploadPreview(kind: "import" | "update", file: File): Promise<ImportPreview | UpdatePreview> {
  const form = new FormData(); form.append("file", file);
  return (await api.post<ImportPreview | UpdatePreview>("/products/" + kind + "/preview", form, { timeout: 120000 })).data;
}
export async function issues(id: string, page: number, severity: string, code: string) {
  return (await api.get<Page<Issue>>("/products/import/" + id + "/issues", { params: { page, limit: 20, severity: severity || undefined, code: code || undefined } })).data;
}
export async function diff(id: string, page: number) {
  return (await api.get<Page<PlanRow>>("/products/update/" + id + "/diff", { params: { page, limit: 20 } })).data;
}
export async function applySession(kind: "import" | "update", id: string, key: string, mode: string) {
  return (await api.post<Result>("/products/" + kind + "/" + id + "/apply", kind === "import" ? {
    mode, createBrands: true, openingStock: true, sellOnline: false, skipExistingNames: false,
  } : {}, { headers: { "Idempotency-Key": key }, timeout: 120000 })).data;
}
export async function grid(filters: Filters) {
  return (await api.get<GridPage>("/products/bulk", { params: filters })).data;
}
export async function saveGrid(changes: GridChange[]) {
  return (await api.patch<GridResult[]>("/products/bulk", changes)).data;
}
export async function websiteSettings() {
  return (await api.get<WebsiteSettings>("/settings/website-price-list")).data;
}
export async function websitePreview(code: string) {
  return (await api.post<WebsitePreview>("/settings/website-price-list/preview", { code })).data;
}
export async function websiteApply(code: string, previewToken: string) {
  return (await api.put<S["WebsiteApplied"]>("/settings/website-price-list", { code, confirm: true, previewToken }, { timeout: 120000 })).data;
}

