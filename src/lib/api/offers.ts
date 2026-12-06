import { api, type Page } from "./client";
import type { MarketingFilters, Offer, OfferInput, OfferPreviewRow, TargetKind, TargetOption } from "./marketing-types";

export async function listOffers(params: MarketingFilters): Promise<Page<Offer>> {
  return (await api.get<Page<Offer>>("/offers", { params })).data;
}

export async function getOffer(id: string): Promise<Offer> {
  return (await api.get<Offer>("/offers/" + encodeURIComponent(id))).data;
}

export async function saveOffer(input: OfferInput, id?: string): Promise<Offer> {
  return (id ? await api.patch<Offer>("/offers/" + encodeURIComponent(id), input) : await api.post<Offer>("/offers", input)).data;
}

export async function previewOffer(input: OfferInput, page: number): Promise<Page<OfferPreviewRow>> {
  return (await api.post<Page<OfferPreviewRow>>("/offers/preview", input, { params: { page, limit: 10 } })).data;
}

export async function endOffer(id: string): Promise<Offer> {
  return (await api.post<Offer>("/offers/" + encodeURIComponent(id) + "/end", {})).data;
}

export async function listOfferTargets(params: { kind: TargetKind; page: number; limit: number; q?: string; ids?: string[] }): Promise<Page<TargetOption>> {
  const { ids, ...filters } = params;
  return (await api.get<Page<TargetOption>>("/offers/targets", { params: { ...filters, ids: ids?.join(",") } })).data;
}
