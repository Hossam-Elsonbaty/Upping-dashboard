import { api, type Bilingual, type Page } from "./client";
import type { MediaAsset } from "./catalog-types";

export async function listMedia(params: { page: number; limit: number; q?: string }): Promise<Page<MediaAsset>> {
  return (await api.get<Page<MediaAsset>>("/media", { params })).data;
}

export async function uploadMedia(file: File): Promise<MediaAsset> {
  const body = new FormData();
  body.append("file", file);
  return (await api.post<MediaAsset>("/media", body)).data;
}

export async function updateMediaAlt(id: string, alt: Bilingual): Promise<MediaAsset> {
  return (await api.patch<MediaAsset>(`/media/${encodeURIComponent(id)}`, { alt })).data;
}

export async function deleteMedia(id: string): Promise<void> {
  await api.delete(`/media/${encodeURIComponent(id)}`);
}
