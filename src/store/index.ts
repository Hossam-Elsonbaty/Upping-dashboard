import { combineReducers, configureStore } from "@reduxjs/toolkit";
import type { Locale } from "@/lib/i18n";
import auth from "./auth";
import preferences, { initialPreferences } from "./preferences";
import toasts from "./toasts";
import tableSelection from "./table-selection";
import mediaPicker from "./media-picker";
import offerDraft from "./offer-draft";

import orderBadge from "./order-badge";
const reducer = combineReducers({ auth, preferences, toasts, tableSelection, mediaPicker, offerDraft, orderBadge });

export function makeStore(locale: Locale = initialPreferences.locale) {
  return configureStore({
    reducer,
    preloadedState: { preferences: { ...initialPreferences, locale } },
    devTools: false,
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<typeof reducer>;
export type AppDispatch = AppStore["dispatch"];
