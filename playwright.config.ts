import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:4173";
const production = process.env.PLAYWRIGHT_USE_BUILD === "1";

export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  timeout: 45000,
  expect: { timeout: 10000 },
  use: {
    baseURL: url,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run ${production ? "start" : "dev"} -- --hostname 127.0.0.1 --port 4173`,
    env: { NEXT_PUBLIC_USE_MOCKS: "1", UPPING_TEST_MOCK_ERRORS: "1" },
    url: url + "/login",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
