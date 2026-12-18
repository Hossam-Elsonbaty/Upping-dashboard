import { chromium } from "@playwright/test";

const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const [key, ...value] = arg.replace(/^--/, "").split("=");
  return [key, value.join("=")];
}));
const base = new URL(args["base-url"] || process.env.SMOKE_BASE_URL || "http://localhost:3000").origin;
const kind = args.kind || "dashboard";
if (!["dashboard", "store", "backend"].includes(kind)) throw new Error("Use --kind=dashboard, store or backend");
let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error.message); }
}
function assert(value, message) { if (!value) throw new Error(message); }
async function request(path, options) {
  return fetch(base + path, { redirect: "manual", ...options });
}
if (kind === "backend") {
  await check("health", async () => assert((await request("/health")).ok, "Health failed"));
  for (const path of ["/openapi/admin.json", "/scalar", "/swagger"])
    await check("production docs " + path, async () => assert((await request(path)).status === 404, "Expected 404"));
  await check("job rejects invalid secret", async () => assert((await request("/internal/jobs/tick", {
    method: "POST", headers: { "X-Upping-Jobs-Secret": "invalid-smoke-secret" }
  })).status === 403, "Expected 403"));
  await check("unknown origin not allowed", async () => {
    const response = await request("/health", { headers: { Origin: "https://unknown-smoke.example" } });
    assert(!response.headers.get("access-control-allow-origin"), "Unknown origin allowed");
  });
} else {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: process.env.SMOKE_LOCAL_TLS === "1" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    const paths = kind === "dashboard" ? ["/login", "/reset-password"] :
      ["/en", "/en/shop", "/en/offers", "/en/cart", "/en/checkout", "/en/account", "/en/sign-in"];
    for (const path of paths) {
      await check("page " + path, async () => {
        const response = await page.goto(base + path, { waitUntil: "domcontentloaded" });
        assert(response?.status() === 200, "Expected 200");
        const headers = response.headers();
        assert(headers["content-security-policy"] && headers["x-content-type-options"] === "nosniff", "Missing security headers");
        if (kind === "dashboard") assert(headers["x-robots-tag"]?.includes("noindex"), "Missing noindex header");
        else {
          const robots = await page.locator('meta[name="robots"]').getAttribute("content").catch(() => "");
          if (["cart", "checkout", "account", "sign-in"].some(s => path.endsWith("/" + s)))
            assert(robots?.includes("noindex"), "Missing noindex metadata");
        }
      });
    }

    await check("API through proxy", async () => {
      const response = await context.request.get(base + (kind === "dashboard" ? "/api/admin/v1/auth/me" : "/api/store/v1/config"));
      assert(kind === "dashboard" ? [200, 401].includes(response.status()) : response.ok(), "Unexpected API status " + response.status());
    });
    if (kind === "dashboard" && process.env.SMOKE_DASHBOARD_EMAIL && process.env.SMOKE_DASHBOARD_PASSWORD) {
      await check("authenticated session cookie", async () => {
        const response = await context.request.post(base + "/api/admin/v1/auth/login", {
          headers: { Origin: base },
          data: { email: process.env.SMOKE_DASHBOARD_EMAIL, password: process.env.SMOKE_DASHBOARD_PASSWORD }
        });
        assert(response.ok(), "Login failed");
        const cookie = (await context.cookies()).find(c => c.name === "__Host-upping-staff");
        assert(cookie && cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax", "Unsafe or missing staff cookie");
        for (const path of ["/orders", "/customers", "/settings", "/staff", "/audit-log", "/products"]) {
          await check("authenticated page " + path, async () => {
            const pageResponse = await page.goto(base + path, { waitUntil: "domcontentloaded" });
            assert(pageResponse?.status() === 200, "Expected 200");
            const h = pageResponse.headers();
            assert(h["x-robots-tag"]?.includes("noindex") && h["content-security-policy"] &&
              h["x-content-type-options"] === "nosniff" && h["x-frame-options"] === "DENY", "Missing security headers");
          });
        }
        const me = await context.request.get(base + "/api/admin/v1/auth/me");
        assert(me.ok(), "Session failed");
        const logout = await context.request.post(base + "/api/admin/v1/auth/logout", { headers: { Origin: base }, data: {} });
        assert(logout.ok(), "Logout failed");
      });
    } else if (kind === "dashboard") console.log("SKIP authenticated cookie check (no smoke credentials)");
    for (const cookie of await context.cookies()) {
      if (cookie.name.includes("upping-staff") || cookie.name.includes("upping-customer"))
        await check("session cookie flags", async () => assert(cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax", "Unsafe cookie"));
    }
    await check("browser console", async () => assert(errors.length === 0, errors.slice(0, 3).join(" | ")));
    await context.close();
  } finally { await browser.close(); }
}
if (args["test-order"]) {
  if (kind !== "store" || args["test-order"] !== "confirm")
    throw new Error("Order testing requires store mode and --test-order=confirm");
  await check("opt-in order and cancellation", async () => {
    const { testOrder } = await import("./smoke-order.mjs");
    await testOrder(base);
  });
}
console.log(JSON.stringify({ kind, base, passed, failed }));
process.exitCode = failed ? 1 : 0;

