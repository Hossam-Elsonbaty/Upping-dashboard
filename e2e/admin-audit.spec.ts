import { test, expect } from "@playwright/test";
import { demoSession } from "./session";
test("successful writes audit changed entities and failed writes leave no entry", async ({ page }) => {
  await demoSession(page, "en");
  const prefix = "/api/admin/v1";
  const query = async (entity: string, action: string) =>
    (
      await (
        await page.request.get(prefix + "/audit", {
          params: { entity, action, actor: "staff-1", limit: 100 },
        })
      ).json()
    ).items;
  const before = await query("orders", "note");
  const order = "UP-48202",
    note = "Private delivery instruction";
  const result = await page.request.patch(prefix + "/orders/" + order + "/note", { data: { note } });
  expect(result.ok()).toBe(true);
  const logs = await query("orders", "note");
  expect(logs).toHaveLength(before.length + 1);
  expect(logs[0]).toMatchObject({
    entityId: order,
    before: { internalNoteSet: false },
    after: { internalNoteSet: true },
  });
  expect(JSON.stringify(logs[0])).not.toContain(note);
  await page.request.patch(prefix + "/orders/" + order + "/note", { data: { note: 123 } });
  expect(await query("orders", "note")).toHaveLength(logs.length);
  const future = await page.request.get(prefix + "/audit?from=2099-01-01");
  expect((await future.json()).total).toBe(0);
  const byName = await page.request.get(prefix + "/audit?actor=Nour&entity=orders&action=note");
  expect((await byName.json()).total).toBeGreaterThan(0);
});
