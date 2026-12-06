import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./session";

describe("login return path", () => {
  it("keeps a same-origin path, query and fragment", () => {
    expect(safeReturnPath("/products?page=2#results")).toBe("/products?page=2#results");
  });

  it("rejects external, malformed and auth/API paths", () => {
    for (const target of ["https://elsewhere.test", "//elsewhere.test", "/\\elsewhere.test", "/\n/elsewhere.test", "/login", "/api/admin/v1/auth/me"]) {
      expect(safeReturnPath(target)).toBe("/");
    }
  });
});
