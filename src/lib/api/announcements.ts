import { api, type Page } from "./client";
import type { Announcement, AnnouncementInput, MarketingFilters } from "./marketing-types";

export async function listAnnouncements(params: MarketingFilters): Promise<Page<Announcement>> {
  return (await api.get<Page<Announcement>>("/announcements", { params })).data;
}

export async function saveAnnouncement(input: AnnouncementInput, id?: string): Promise<Announcement> {
  return (id ? await api.patch<Announcement>("/announcements/" + encodeURIComponent(id), input) : await api.post<Announcement>("/announcements", input)).data;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await api.delete("/announcements/" + encodeURIComponent(id));
}
