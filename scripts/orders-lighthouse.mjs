import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const url = "http://127.0.0.1:4174";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "4174"],
  {
    env: { ...process.env, NEXT_PUBLIC_USE_MOCKS: "1" },
    windowsHide: true,
    stdio: "inherit",
  },
);
let browser;
try {
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    await setTimeout(500);
    if (server.exitCode !== null) throw new Error("Test server stopped");
    ready = await fetch(url + "/login")
      .then((r) => r.ok)
      .catch(() => false);
  }
  if (!ready) throw new Error("Test server did not start");
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ["--remote-debugging-port=9244"],
  });
  const connection = await chromium.connectOverCDP("http://127.0.0.1:9244");
  const context = connection.contexts()[0];
  const response = await context.request.post(url + "/api/admin/v1/auth/login", {
    data: { email: "owner@upping.test", password: "Upping123!" },
  });
  if (!response.ok()) throw new Error("Mock sign-in failed");
  await context.addCookies([{ name: "upping_admin_locale", value: "en", url }]);
  const page = await context.newPage();
  await page.goto(url + "/orders");
  await page.getByTestId("orders-list").waitFor();
  const { lhr, report } = await lighthouse(url + "/orders", {
    port: 9244,
    output: "html",
    disableStorageReset: true,
    formFactor: "mobile",
    logLevel: "error",
  });
  if (
    lhr.runtimeError ||
    new URL(lhr.finalDisplayedUrl).pathname !== "/orders" ||
    lhr.configSettings.formFactor !== "mobile"
  )
    throw new Error("Orders mobile audit did not finish");
  await mkdir("evidence", { recursive: true });
  await writeFile("evidence/phase-d-orders-lighthouse.html", report);
  await writeFile("evidence/phase-d-orders-lighthouse.json", JSON.stringify(lhr));
  console.log(Object.fromEntries(Object.entries(lhr.categories).map(([name, c]) => [name, c.score])));
} finally {
  await browser?.close();
  server.kill();
}
