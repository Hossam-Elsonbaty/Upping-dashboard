import { describe, expect, it } from "vitest";
import { announcementSchema, bannerSchema, isStoreLink, offerSchema, promoSchema, scheduleStatus } from "./marketing-validation";
import { discountedPrice, matchTargets, offerStatus, previewVariantPrice } from "./mock/marketing-store";
import { makeStore } from "@/store";
import { sessionCleared } from "@/store/auth";
import { draftChanged, draftOpened, draftStepChanged, draftTargetToggled, selectOfferDraft } from "@/store/offer-draft";

const now = Date.parse("2026-12-06T12:00:00Z");
const date = (hours: number) => new Date(now + hours * 3600000).toISOString();
const text = { en: "A title", ar: "عنوان" };
const schedule = { startsAt: null, endsAt: null, isActive: true };
const offer = { name: text, type: "percent", value: 18, startsAt: date(1), endsAt: date(2), targets: [{ kind: "products", id: "1" }] } as const;

describe("Phase C validation and pricing", () => {
  it("requires both banner assets and bilingual title and alt text", () => {
    const draft = { ...schedule, title: text, alt: text, subtitle: text, ctaLabel: text, desktopMediaId: "1", mobileMediaId: "2", linkType: "offers", linkTarget: "" };
    expect(bannerSchema.safeParse(draft).success).toBe(true);
    const invalid = bannerSchema.safeParse({ ...draft, mobileMediaId: "", title: { en: "Title", ar: "" }, alt: { en: "", ar: "وصف" } });
    expect(invalid.error?.issues.map((issue) => issue.path.join("."))).toEqual(expect.arrayContaining(["mobileMediaId", "title.ar", "alt.en"]));
  });

  it("accepts storefront paths and HTTP links and rejects unsafe announcement links", () => {
    for (const url of ["/offers", "https://example.test/offer", "http://localhost:3000/shop"]) expect(isStoreLink(url)).toBe(true);
    for (const url of ["//example.test", "/\\example.test", "javascript:alert(1)", "https://user@example.test", "/bad path"]) {
      expect(announcementSchema.safeParse({ ...schedule, text, link: url }).success).toBe(false);
    }
  });

  it("classifies scheduled, ended, active and disabled content at date boundaries", () => {
    expect(scheduleStatus({ ...schedule, startsAt: date(0) }, now)).toBe("active");
    expect(scheduleStatus({ ...schedule, startsAt: date(1) }, now)).toBe("scheduled");
    expect(scheduleStatus({ ...schedule, endsAt: date(0) }, now)).toBe("ended");
    expect(scheduleStatus({ ...schedule, isActive: false }, now)).toBe("inactive");
    expect(offerStatus({ startsAt: date(1), endsAt: date(3), endedAt: date(0) }, now)).toBe("ended");
  });

  it("rejects offers with no targets, invalid date order or percentage above 100", () => {
    expect(offerSchema.safeParse(offer).success).toBe(true);
    const result = offerSchema.safeParse({ ...offer, targets: [], endsAt: date(0), value: 101 });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(expect.arrayContaining(["targets", "endsAt", "value"]));
  });

  it("rounds percentage and fixed discounts to cents, caps at zero and keeps the best price", () => {
    expect(discountedPrice(12.35, { type: "percent", value: 10 })).toBe(11.11);
    expect(discountedPrice(100, { type: "fixed", value: 250 })).toBe(0);
    expect(previewVariantPrice(120, 90, { type: "percent", value: 20 })).toEqual({ oldPrice: 90, newPrice: 90 });
    expect(previewVariantPrice(120, 90, { type: "fixed", value: 40.25 })).toEqual({ oldPrice: 90, newPrice: 79.75 });
  });

  it("matches any product, category or brand target without multiplying rows", () => {
    const product = { id: "p", categoryId: "c", brandId: "b" };
    expect(matchTargets(product, [{ kind: "products", id: "p" }, { kind: "brands", id: "b" }])).toBe(true);
    expect(matchTargets(product, [{ kind: "categories", id: "c" }])).toBe(true);
    expect(matchTargets(product, [{ kind: "products", id: "c" }])).toBe(false);
  });

  it("normalizes promo codes and enforces compatible usage limits", () => {
    const promo = { ...schedule, code: " upping10 ", description: text, type: "percent", value: 10, minSubtotal: null, maxDiscount: null, usageLimit: 20, perUserLimit: 1 };
    expect(promoSchema.parse(promo).code).toBe("UPPING10");
    expect(promoSchema.safeParse({ ...promo, perUserLimit: 21 }).error?.issues[0].message).toBe("perUserOverLimit");
    expect(promoSchema.safeParse({ ...promo, code: "bad code" }).success).toBe(false);
  });

  it("retains the offer draft across wizard steps and clears it with the staff session", () => {
    const store = makeStore();
    store.dispatch(draftOpened({ key: "new" }));
    store.dispatch(draftChanged({ name: text, value: 18 }));
    store.dispatch(draftTargetToggled({ kind: "brands", id: "brand-1" }));
    store.dispatch(draftStepChanged(2));
    store.dispatch(draftOpened({ key: "new" }));
    expect(selectOfferDraft(store.getState())).toMatchObject({ edited: true, step: 2, input: { name: text, value: 18, targets: [{ kind: "brands", id: "brand-1" }] } });
    store.dispatch(sessionCleared());
    expect(selectOfferDraft(store.getState())).toMatchObject({ key: null, step: 0, edited: false });
  });
});
