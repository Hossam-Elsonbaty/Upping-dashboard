import { describe, it, expect } from "vitest";
import { contactLinks, csv, nextStatuses, statuses } from "./sales";
import { makeStore } from "@/store";
import { countChanged, soundChanged } from "@/store/order-badge";
import { sessionCleared } from "@/store/auth";

describe("order transitions", () => {
  const legal = [
    ["placed", "shipped"],
    ["placed", "cancelled"],
    ["shipped", "out_for_delivery"],
    ["shipped", "cancelled"],
    ["out_for_delivery", "delivered"],
    ["delivered", "refunded"],
  ];
  for (const from of statuses)
    it("guards every transition from " + from, () => {
      for (const to of statuses)
        expect(nextStatuses[from].includes(to)).toBe(
          legal.some((pair) => pair[0] === from && pair[1] === to),
        );
    });
});
describe("CSV exports", () => {
  for (const [name, prefix] of Object.entries({ equals: "=", plus: "+", minus: "-", at: "@", tab: "\t" }))
    it("neutralizes " + name + " at the beginning of each cell", () => {
      expect(csv([[prefix + "x", "safe", prefix + "y"]])).toBe(
        "\uFEFF\"'" + prefix + 'x","safe","\'' + prefix + 'y"',
      );
    });
  it("writes UTF-8 BOM, Arabic, quoted separators, newlines and doubled quotes", () => {
    const result = csv([
      ["ندى", "a,b"],
      ['a"b', "x\ny"],
    ]);
    expect([...new TextEncoder().encode(result).slice(0, 3)]).toEqual([239, 187, 191]);
    expect(result).toContain('"ندى","a,b"\r\n"a""b","x\ny"');
  });
});
it("localizes WhatsApp and normalizes Egyptian and international numbers", () => {
  for (const p of ["01012345670", "+20 1012345670", "00201012345670"]) {
    expect(contactLinks(p, "UP-1", "ar").call).toBe("tel:+201012345670");
    expect(decodeURIComponent(contactLinks(p, "UP-1", "ar").whatsapp)).toContain(
      "https://wa.me/201012345670?text=مرحباً، نتواصل معك بخصوص طلبك UP-1",
    );
  }
});
it("resets new order count and optional sound when the session ends", () => {
  const s = makeStore();
  s.dispatch(countChanged(3));
  s.dispatch(soundChanged(true));
  expect(s.getState().orderBadge).toEqual({ count: 3, sound: true });
  s.dispatch(sessionCleared());
  expect(s.getState().orderBadge).toEqual({ count: 0, sound: false });
});
