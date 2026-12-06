import { api, type Page } from "./client";
import type { Banner, BannerInput, MarketingFilters } from "./marketing-types";

export async function listBanners(params: MarketingFilters): Promise<Page<Banner>> {
  return (await api.get<Page<Banner>>("/banners", { params })).data;
}

export async function getBanner(id: string): Promise<Banner> {
  return (await api.get<Banner>("/banners/" + encodeURIComponent(id))).data;
}

export async function saveBanner(input: BannerInput, id?: string): Promise<Banner> {
  return (id ? await api.patch<Banner>("/banners/" + encodeURIComponent(id), input) : await api.post<Banner>("/banners", input)).data;
}

export async function reorderBanner(id: string, direction: "up" | "down"): Promise<void> {
  await api.patch("/banners/reorder", { id, direction });
}

export async function deleteBanner(id: string): Promise<void> {
  await api.delete("/banners/" + encodeURIComponent(id));
}
