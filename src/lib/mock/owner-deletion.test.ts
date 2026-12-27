import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import type { StaffUser } from "@/lib/permissions";
import { db } from "./catalog-store";
import { mockOwnerDeletion } from "./owner-deletion";

const owner: StaffUser = { id: "owner", name: "Owner", email: "owner@example.test", role: "Owner", permissions: [] };
const editor: StaffUser = { ...owner, id: "editor", role: "ContentEditor" };
const request = (method: string) => new NextRequest("https://localhost/api/admin/v1/categories/test", { method });

describe("owner deletion", () => {
  it("rejects non-owners and reports linked products", async () => {
    const category = db.taxonomy.categories.find(c => db.products.some(p => p.categoryId === c.id))!;
    expect(mockOwnerDeletion(request("DELETE"), editor, "categories", category.id)?.status).toBe(403);
    const check = mockOwnerDeletion(request("GET"), owner, "categories", category.id, "deletion-check")!;
    expect((await check.json()).blockers.products).toBeGreaterThan(0);
    expect(mockOwnerDeletion(request("DELETE"), owner, "categories", category.id)?.status).toBe(409);
    expect(db.taxonomy.categories.some(c => c.id === category.id)).toBe(true);
  });

  it("removes an unreferenced category for an owner", () => {
    const id = crypto.randomUUID();
    db.taxonomy.categories.push({ id, name: { en: "Test", ar: "اختبار" }, slug: "test", mediaId: "",
      isActive: true, sortOrder: 0, productCount: 0, thumbnailUrl: "" });
    expect(mockOwnerDeletion(request("DELETE"), owner, "categories", id)?.status).toBe(204);
    expect(db.taxonomy.categories.some(c => c.id === id)).toBe(false);
  });
});
