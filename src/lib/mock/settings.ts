import type { StoreSettings } from "@/lib/api/settings";
const defaults: StoreSettings = {
  printLogoUrl: "",
  storeName: { en: "Upping", ar: "أبينغ" },
  address: { en: "", ar: "" },
  contactEmail: "hello@upping.com",
  contactPhone: "+201080693891",
  shippingFee: 20,
  freeShippingThreshold: 600,
  maxQuantity: 3,
  deliveryMinDays: 2,
  deliveryMaxDays: 5,
  vatRate: 0,
  whatsAppNumber: "201080693891",
  instagram: "https://instagram.com/upping.beauty",
  facebook: "",
};
const memory = globalThis as typeof globalThis & {
  uppingSettings?: { values: StoreSettings; refreshedAt: string | null };
};
export const settings = (memory.uppingSettings ??= { values: defaults, refreshedAt: null });
