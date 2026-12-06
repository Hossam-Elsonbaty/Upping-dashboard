import { describe, expect, it } from "vitest";
import { makeStore } from "./index";
import { selectAuthStatus, selectPermissions, selectUser, sessionCheckFailed, sessionCleared, sessionExpired, sessionLoaded, sessionStarted } from "./auth";
import { localeChanged, selectLocale, selectSidebarCollapsed, sidebarChanged } from "./preferences";
import { selectCurrentToast, toastAdded, toastDismissed } from "./toasts";
import { rowsToggled, selectRows, tableSelectionCleared } from "./table-selection";
import { pickerAssetToggled, pickerClosed, pickerOpened, selectPickedIds, selectPickerOwner } from "./media-picker";
import type { StaffUser } from "@/lib/permissions";

const editor: StaffUser = { id: "editor", name: "Editor", email: "editor@upping.test", role: "ContentEditor", permissions: ["catalog.write"] };

describe("shared dashboard state", () => {
  it("loads the staff identity and permission selectors and clears them at sign-out", () => {
    const store = makeStore();
    expect(selectAuthStatus(store.getState())).toBe("checking");
    store.dispatch(sessionCheckFailed());
    expect(selectAuthStatus(store.getState())).toBe("error");
    store.dispatch(sessionStarted());
    store.dispatch(sessionLoaded(editor));
    expect(selectUser(store.getState())).toEqual(editor);
    expect(selectPermissions(store.getState())).toEqual(["catalog.write"]);
    store.dispatch(sessionExpired());
    expect(selectAuthStatus(store.getState())).toBe("expired");
    store.dispatch(sessionCleared());
    expect(selectUser(store.getState())).toBeNull();
    expect(selectPermissions(store.getState())).toEqual([]);
  });

  it("keeps language and sidebar preferences when the staff session ends", () => {
    const store = makeStore("ar");
    expect(selectLocale(store.getState())).toBe("ar");
    expect(selectSidebarCollapsed(store.getState())).toBe(false);
    store.dispatch(localeChanged("en"));
    store.dispatch(sidebarChanged(true));
    store.dispatch(sessionCleared());
    expect(selectLocale(store.getState())).toBe("en");
    expect(selectSidebarCollapsed(store.getState())).toBe(true);
  });

  it("reads notifications in order and clears the queue at sign-out", () => {
    const store = makeStore();
    store.dispatch(toastAdded("Saved"));
    store.dispatch(toastAdded("Uploaded"));
    const first = selectCurrentToast(store.getState())!;
    expect(first.message).toBe("Saved");
    store.dispatch(toastDismissed(first.id));
    expect(selectCurrentToast(store.getState())?.message).toBe("Uploaded");
    store.dispatch(sessionCleared());
    expect(selectCurrentToast(store.getState())).toBeUndefined();
  });

  it("keeps independently selected rows across pages of each table", () => {
    const store = makeStore();
    store.dispatch(rowsToggled({ table: "products", ids: ["1", "2"] }));
    store.dispatch(rowsToggled({ table: "products", ids: ["3"] }));
    store.dispatch(rowsToggled({ table: "products", ids: ["1", "2"] }));
    expect(selectRows(store.getState(), "products")).toEqual(["3"]);
    expect(selectRows(store.getState(), "orders")).toEqual([]);
    store.dispatch(tableSelectionCleared("products"));
    expect(selectRows(store.getState(), "products")).toEqual([]);
  });

  it("selects only media IDs and closes only the active picker owner", () => {
    const store = makeStore();
    store.dispatch(pickerOpened("form"));
    store.dispatch(pickerAssetToggled({ id: "desktop", multiple: true }));
    store.dispatch(pickerAssetToggled({ id: "mobile", multiple: true }));
    store.dispatch(pickerClosed("another-form"));
    expect(selectPickerOwner(store.getState())).toBe("form");
    expect(selectPickedIds(store.getState())).toEqual(["desktop", "mobile"]);
    store.dispatch(pickerAssetToggled({ id: "replacement", multiple: false }));
    expect(selectPickedIds(store.getState())).toEqual(["replacement"]);
    store.dispatch(pickerClosed("form"));
    expect(selectPickerOwner(store.getState())).toBeNull();
    expect(selectPickedIds(store.getState())).toEqual([]);
  });
});
