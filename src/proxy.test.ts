import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

const request = () => new NextRequest("https://dashboard.test/api/admin/v1/auth/me", {
  headers: { "x-upping-proxy-secret": "spoofed", "x-forwarded-for": "192.0.2.1" },
});

it("overwrites the upstream secret without setting a public response header", () => {
  vi.stubEnv("PROXY_SHARED_SECRET", "server-value");
  const response = proxy(request());
  expect(response.headers.get("x-middleware-request-x-upping-proxy-secret")).toBe("server-value");
  expect(response.headers.has("x-upping-proxy-secret")).toBe(false);
});

it("drops untrusted forwarding headers without a configured deployment", () => {
  vi.stubEnv("PROXY_SHARED_SECRET", "");
  vi.stubEnv("VERCEL", "");
  const response = proxy(request());
  expect(response.headers.has("x-middleware-request-x-upping-proxy-secret")).toBe(false);
  expect(response.headers.has("x-middleware-request-x-forwarded-for")).toBe(false);
});

it("allows signed-out reset and keeps staff administration behind login", () => {
  const reset = proxy(new NextRequest("https://dashboard.test/reset-password"));
  expect(reset.headers.has("location")).toBe(false);
  const staff = proxy(new NextRequest("https://dashboard.test/staff"));
  expect(staff.headers.get("location")).toBe("https://dashboard.test/login?returnTo=%2Fstaff");
});
