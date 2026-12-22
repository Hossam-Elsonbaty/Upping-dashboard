import { defineConfig } from "@playwright/test";

const url = "https://localhost:4175";
const { UPPING_HTTPS_CERT: cert, UPPING_HTTPS_KEY: key, NODE_EXTRA_CA_CERTS: ca } = process.env;
const tls = cert && key ? ` --experimental-https-cert "${cert}" --experimental-https-key "${key}"` +
  (ca ? ` --experimental-https-ca "${ca}"` : "") : "";

export default defineConfig({
  globalSetup: "./e2e-live/auth-setup.ts",
  testDir: "./e2e-live",
  outputDir: "test-results/live",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    storageState: "test-results/auth/Owner.json",
    extraHTTPHeaders: { Origin: url },
    baseURL: url,
    actionTimeout: 25000,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    ignoreHTTPSErrors: true,
    trace: "off",
  },
  webServer: {
    command: "npm run dev -- --hostname localhost --port 4175 --experimental-https" + tls,
    env: { NEXT_PUBLIC_USE_MOCKS: "0", NEXT_PUBLIC_MOCK_AREAS: "" },
    url: url + "/login",
    ignoreHTTPSErrors: true,
    timeout: 180000,
  },
});
