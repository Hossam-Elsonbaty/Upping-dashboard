import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate, isLocale } from "./i18n";

describe("dashboard formatting", () => {
  it("matches storefront EGP labels and Latin digits", () => {
    expect(formatCurrency(540, "en")).toBe("EGP 540");
    expect(formatCurrency(540, "ar")).toBe("540 ج.م");
  });

  it("uses the Cairo calendar date when UTC is still on the prior day", () => {
    expect(formatDate("2026-12-05T22:30:00Z", "en")).toBe("6 Dec 2026");
    expect(formatDate("2026-12-05T22:30:00Z", "ar")).toMatch(/^6\s/u);
  });

  it("accepts only supported locale preferences", () => {
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
