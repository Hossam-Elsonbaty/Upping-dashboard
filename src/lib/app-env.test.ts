import { afterEach, describe, expect, it, vi } from "vitest";
import { isStaging } from "./app-env";
import { GET } from "../app/robots.txt/route";

afterEach(() => vi.unstubAllEnvs());

describe("deployment mode", () => {
  it("disallows all crawlers in staging", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    expect(isStaging()).toBe(true);
    const response = GET();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("does not serve staging robots in production", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    expect(isStaging()).toBe(false);
    expect(GET().status).toBe(404);
  });
});
