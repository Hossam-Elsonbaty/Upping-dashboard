import { describe, expect, test } from "vitest";
import { printLogoUrlSchema } from "./admin-validation";

describe("print logo URL", () => {
  test.each(["", "https://example.com/logo.png"])("accepts %s", value => {
    expect(printLogoUrlSchema.safeParse(value).success).toBe(true);
  });
  test.each(["http://example.com/logo.png", "/logo.png", "javascript:alert(1)", "invalid"])("rejects %s", value => {
    expect(printLogoUrlSchema.safeParse(value).success).toBe(false);
  });
});
