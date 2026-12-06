import { api, type Page } from "./client";
import type { MarketingFilters, Promo, PromoInput, PromoRedemption } from "./marketing-types";

export async function listPromos(params: MarketingFilters): Promise<Page<Promo>> {
  return (await api.get<Page<Promo>>("/promo-codes", { params })).data;
}

export async function savePromo(input: PromoInput, id?: string): Promise<Promo> {
  return (id ? await api.patch<Promo>("/promo-codes/" + encodeURIComponent(id), input) : await api.post<Promo>("/promo-codes", input)).data;
}

export async function listPromoRedemptions(id: string, page: number): Promise<Page<PromoRedemption>> {
  return (await api.get<Page<PromoRedemption>>("/promo-codes/" + encodeURIComponent(id) + "/usage", { params: { page, limit: 10 } })).data;
}
