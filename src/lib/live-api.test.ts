import { describe, expect, it } from "vitest";
import { phaseTwoMocks, liveAreas } from "./api-routing";
import { makeStore } from "../store";
import { selectAuthStatus, selectPermissions, selectUser, sessionDenied, sessionLoaded } from "../store/auth";
import { validationFields } from "./validation-errors";

describe("Phase 2 API routing", () => {
  it("separates staff from auth and keeps settings refresh local", () => {
    expect(liveAreas(phaseTwoMocks, false)).toEqual(["auth", "products", "categories", "brands",
      "inventory", "media", "banners", "announcements", "offers", "promo-codes"]);
    expect(liveAreas("orders, staff", false)).toContain("customers");
    expect(liveAreas("", false)).toContain("staff");
  });
  it("supports both standalone switches and rejects invalid mixed configurations", () => {
    expect(liveAreas("all", false)).toEqual([]);
    expect(liveAreas(phaseTwoMocks, true)).toEqual([]);
    expect(() => liveAreas("auth", false)).toThrow();
    expect(() => liveAreas("typo", false)).toThrow();
  });
});

it("drops previously granted permissions when the session check returns 403", () => {
  const store = makeStore();
  store.dispatch(sessionLoaded({ id: "id", email: "editor@upping.test", name: "Editor", role: "ContentEditor", permissions: ["catalog.write"] }));
  store.dispatch(sessionDenied());
  expect(selectAuthStatus(store.getState())).toBe("forbidden");
  expect(selectUser(store.getState())).toBeNull();
  expect(selectPermissions(store.getState())).toEqual([]);
});

describe("API validation", () => {
  const failure = { status: 422, code: "VALIDATION_ERROR", message: "Check the submitted values." };
  it("preserves dotted paths and maps bilingual parent errors", () => {
    expect(validationFields({ ...failure, fields: {
      "variants.1.sku": "That SKU is already in use.", name: failure.message,
      "images.0.mediaId": "Select an existing media asset.", slug: "duplicateValue",
    }})).toEqual({
      "variants.1.sku": "duplicateValue", "name.en": "checkForm", "name.ar": "checkForm",
      "images.0.mediaId": "missingMedia", slug: "duplicateValue",
    });
  });
  it("associates stock underflow and image failures with the editable inputs", () => {
    expect(validationFields({ ...failure, code: "OUT_OF_STOCK", status: 409, fields: { variantId: "id" } }))
      .toEqual({ qtyDelta: "adjustmentExceeds" });
    expect(validationFields({ ...failure, fields: { file: "The image could not be decoded." } }))
      .toEqual({ file: "imageDecode" });
    expect(validationFields({ ...failure, status: 413 })).toEqual({ file: "imageSize" });
  });
  it("leaves serialized media references intact for deletion conflicts", () => {
    const fields = { usedIn: '[{"type":"products"}]' };
    expect(validationFields({ ...failure, status: 409, code: "CONFLICT", fields })).toEqual(fields);
  });
});
