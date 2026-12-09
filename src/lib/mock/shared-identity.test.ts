import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { withSharedIdentity } from "./shared-identity";
import { auditWrite } from "./audit-store";
import { startSession, getSession, endSession, resetPassword, sessionSeconds } from "./auth";
let stored: string | null;
beforeEach(() => {
  stored = null;
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://store.example");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const [, script, , , before, next] = JSON.parse(String(init.body));
    if (!script.includes("SET")) return Response.json({ result: stored });
    if ((stored ?? "") !== before) return Response.json({ result: 0 });
    stored = next;
    return Response.json({ result: 1 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
const email = "owner@upping.test";
async function login() {
  let token = "";
  await withSharedIdentity(true, () =>
    auditWrite(
      "POST",
      ["auth", "login"],
      () => "anonymous",
      async () => {
        const session = startSession({ email, password: "Upping123!" })!;
        token = session.token;
        return Response.json(session.user);
      },
    ),
  );
  return token;
}
const status = (token: string) =>
  withSharedIdentity(false, async () => new Response(null, { status: getSession(token) ? 200 : 401 })).then(
    (r) => r.status,
  );
it("recognizes concurrent logins across isolated request state and revokes only the signed-out session", async () => {
  const [a, b] = await Promise.all([login(), login()]);
  expect(await status(a)).toBe(200);
  expect(await status(b)).toBe(200);
  expect(stored).not.toContain(a);
  await withSharedIdentity(true, () =>
    auditWrite(
      "POST",
      ["auth", "logout"],
      () => "staff-1",
      async () => {
        endSession(a);
        return new Response(null, { status: 204 });
      },
    ),
  );
  expect(await status(a)).toBe(401);
  expect(await status(b)).toBe(200);
});
it("honors password reset revocation across instances and keeps the eight-hour expiry", async () => {
  const token = await login();
  await withSharedIdentity(true, () =>
    auditWrite(
      "POST",
      ["staff", "staff-1", "reset-password"],
      () => "staff-1",
      async () => {
        resetPassword(email, "changed-test-password");
        return new Response(null, { status: 204 });
      },
    ),
  );
  expect(stored).not.toContain("changed-test-password");
  expect(await status(token)).toBe(401);
  stored = null;
  const fresh = await login();
  vi.useFakeTimers();
  vi.setSystemTime(Date.now() + sessionSeconds * 1000 + 1);
  expect(await status(fresh)).toBe(401);
});
it("returns service unavailable rather than expiring sessions when storage is unreachable", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("unavailable")));
  expect(await status("cookie")).toBe(503);
});
