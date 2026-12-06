import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { defaultLocale, isLocale, localeCookie, type Locale } from "@/lib/i18n";
import type { RootState } from "./index";

export const initialPreferences = { locale: defaultLocale as Locale, sidebarCollapsed: false };
const preferences = createSlice({
  name: "preferences",
  initialState: initialPreferences,
  reducers: {
    localeChanged: (state, { payload }: PayloadAction<Locale>) => { state.locale = payload; },
    sidebarChanged: (state, { payload }: PayloadAction<boolean>) => { state.sidebarCollapsed = payload; },
  },
});

export const { localeChanged, sidebarChanged } = preferences.actions;
export const selectLocale = (state: RootState) => state.preferences.locale;
export const selectSidebarCollapsed = (state: RootState) => state.preferences.sidebarCollapsed;

const sidebarKey = "upping.sidebar.collapsed";

export function readSidebarPreference() {
  try { return localStorage.getItem(sidebarKey) === "true"; } catch { return false; }
}

export function saveSidebarPreference(collapsed: boolean) {
  try { localStorage.setItem(sidebarKey, String(collapsed)); } catch { /* Storage is optional. */ }
}

async function languageKey(staffId: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(staffId));
  return "upping.language." + Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

export async function resolveStaffLocale(staffId: string, fallback: Locale) {
  try {
    const key = await languageKey(staffId);
    const legacyKey = "upping.locale." + staffId;
    const stored = localStorage.getItem(key) ?? localStorage.getItem(legacyKey);
    const locale = isLocale(stored) ? stored : fallback;
    localStorage.setItem(key, locale);
    localStorage.removeItem(legacyKey);
    return locale;
  } catch {
    return fallback;
  }
}

export async function saveStaffLocale(staffId: string, locale: Locale) {
  try { localStorage.setItem(await languageKey(staffId), locale); } catch { /* Storage is optional. */ }
}

export function writeLocaleCookie(locale: Locale) {
  document.cookie = localeCookie + "=" + locale + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
}

export default preferences.reducer;
