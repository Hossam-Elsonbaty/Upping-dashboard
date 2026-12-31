import type { components } from "../admin.generated";
import { api, type Bilingual } from "./client";
export interface StoreIdentity {
  storeName: Bilingual;
  address: Bilingual;
  contactEmail: string;
  contactPhone: string;
}
export interface StoreSettings extends StoreIdentity {
  printLogoUrl: string;
  shippingFee: number;
  freeShippingThreshold: number;
  maxQuantity: number;
  deliveryMinDays: number;
  deliveryMaxDays: number;
  vatRate: number;
  whatsAppNumber: string;
  instagram: string;
  facebook: string;
}
export async function getSettings() {
  const data = (await api.get<components["schemas"]["SettingsForm"] & { printLogoUrl?: string | null }>("/settings")).data;
  return { ...data, printLogoUrl: data.printLogoUrl ?? "" };
}
export async function getStoreIdentity() {
  return (await api.get<StoreIdentity>("/settings/identity")).data;
}
export async function saveSettings(input: StoreSettings) {
  return (await api.patch<StoreSettings>("/settings", input)).data;
}
export async function refreshStorefront() {
  return (await api.post<{ refreshedAt: string }>("/cache/revalidate", {})).data;
}
