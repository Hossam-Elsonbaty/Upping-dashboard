import { describe, expect, it } from "vitest";
import { canConfirm, displayValue, latinDigits, parseMoney, priceWarnings, validUpload } from "./product-tools";
describe("Product tools", () => {
  it("normalizes Arabic and Persian digits", () => {
    expect(latinDigits("١٢٣٫۴۵")).toBe("123.45");
    expect(parseMoney("١٢٫٥٠")).toBe(12.5);
  });
  it("rejects invalid money and preserves blank tiers", () => {
    expect(parseMoney("")).toBeNull();
    for (const v of ["-1","1.234","abc","1e3"]) expect(parseMoney(v)).toBeUndefined();
  });
  it("detects tier order, below cost and large changes", () => {
    expect(priceWarnings([100,120,50],60,[100,80,50])).toEqual(["order","below","change"]);
    expect(priceWarnings([100,null,80],50,[100,null,80])).toEqual([]);
  });
  it("validates upload size and extension", () => {
    expect(validUpload({name:"file.XLSX",size:10})).toBeNull();
    expect(validUpload({name:"file.xls",size:10})).toBe("type");
    expect(validUpload({name:"file.xlsx",size:5242881})).toBe("size");
    expect(validUpload({name:"file.xlsx",size:0})).toBe("empty");
  });
  it("requires the selected list name and renders diff values", () => {
    expect(canConfirm("Retail","retail")).toBe(false);
    expect(canConfirm("Retail"," Retail ")).toBe(true);
    expect(displayValue(null)).toBe("—");
    expect(displayValue(12)).toBe("12");
  });
});

