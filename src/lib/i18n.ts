import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export type Locale = "ar" | "en";
export const defaultLocale: Locale = "ar";
export const localeCookie = "upping_admin_locale";

export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export const messages = { ar, en };

export function formatCurrency(value: number, locale: Locale) {
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    numberingSystem: "latn",
    maximumFractionDigits: 0,
  }).format(value);

  return locale === "ar" ? `${amount} ${messages.ar.currency}` : `${messages.en.currency} ${amount}`;
}

export function formatDate(value: string | Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    numberingSystem: "latn",
    timeZone: "Africa/Cairo",
  }).format(new Date(value));
}
