import { describe, it, expect } from "vitest";
import { staffSchema, staffConflict, settingsSchema } from "./admin-validation";
import { realAreas } from "./api-routing";
import { settings } from "./mock/settings";
const owner = { id: "1", name: "Owner", email: "a@example.test", role: "Owner" as const, active: true };
describe("staff invariants", () => {
  it("protects the final active Owner from demotion and deactivation", () => {
    for (const role of [null, "Admin"] as const)
      expect(staffConflict(owner, "other", 1, role)).toBe("lastOwner");
  });
  it("blocks self-demotion even with another active Owner", () =>
    expect(staffConflict(owner, owner.email, 2, "Admin")).toBe("ownAccount"));
  it("permits another Owner to manage a peer if an active Owner remains", () =>
    expect(staffConflict(owner, "other", 2, null)).toBeNull());
});
it("rejects reversed delivery windows and unsafe social URL schemes", () => {
  expect(settingsSchema.safeParse({ ...settings.values, deliveryMinDays: 10 }).success).toBe(false);
  expect(settingsSchema.safeParse({ ...settings.values, instagram: "invalid" }).success).toBe(false);
});
it("routes dependent identity and staff operations together", () => {
  expect(realAreas("settings")).toEqual(["settings", "cache", "auth", "staff"]);
  expect(realAreas("")).toEqual([]);
  expect(() => realAreas("unknown")).toThrow();
});

it("accepts staff creation without a password", () => {
  expect(staffSchema.parse({name:"Operator",email:"operator@example.test",role:"Warehouse"})).toEqual({name:"Operator",email:"operator@example.test",role:"Warehouse"});
});
