import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e-live", testMatch: "product-tools.spec.ts", workers: 1, timeout: 120000,
  expect: { timeout: 20000 }, outputDir: "test-results/product-tools",
  use: { baseURL: "http://localhost:4175", channel: "chrome", ignoreHTTPSErrors: true, extraHTTPHeaders: { Origin: "http://localhost:4175" } },
});

