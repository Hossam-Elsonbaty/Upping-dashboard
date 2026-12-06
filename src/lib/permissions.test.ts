import { describe, expect, it } from "vitest";
import { hasPermission, rolePermissions, visibleNavigation, type Role } from "./permissions";

const user = (role: Role) => ({ id: "1", name: role, email: "test@upping.test", role, permissions: rolePermissions[role] });

describe("staff permissions", () => {
  it("shows catalog and content to editors and hides restricted groups", () => {
    const paths = visibleNavigation(user("ContentEditor")).flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toContain("/products");
    expect(paths).toContain("/media");
    expect(paths).not.toContain("/orders");
    expect(paths).not.toContain("/staff");
  });

  it("reserves staff access for owners and lets warehouse staff adjust stock", () => {
    expect(hasPermission(user("Owner"), ["staff.manage"])).toBe(true);
    expect(hasPermission(user("Admin"), ["staff.manage"])).toBe(false);
    expect(hasPermission(user("Warehouse"), ["inventory.adjust"])).toBe(true);
    expect(hasPermission(user("Warehouse"), ["catalog.write"])).toBe(false);
  });
});
