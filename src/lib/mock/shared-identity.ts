import { identityContext, newIdentity } from "./auth";
import { problem } from "./http";

// The comparison and replacement run atomically on the primary, including first use.
const compareAndSet =
  "local old=redis.call('GET',KEYS[1]); if (old or '')~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1";
class Conflict extends Error {}
class StoreUnavailable extends Error {}
export async function withSharedIdentity(write: boolean, operation: () => Promise<Response>) {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url && !token && !process.env.VERCEL) return operation();
  const unavailable = () =>
    problem(503, "SESSION_STORE_UNAVAILABLE", "Configure the shared mock session store");
  if (!url?.startsWith("https://") || !token) return unavailable();
  const key = [
    "upping",
    "mock-identity",
    "v1",
    process.env.VERCEL_PROJECT_ID ?? "dashboard",
    process.env.VERCEL_ENV ?? "local",
    process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : "",
  ].join(":");
  async function command(args: string[]) {
    try {
      const response = await fetch(url!, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(args),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new StoreUnavailable();
      const reply = await response.json();
      if (reply.error || !("result" in reply)) throw new StoreUnavailable();
      return reply.result;
    } catch {
      throw new StoreUnavailable();
    }
  }
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      // EVAL_RO is not used: reading the primary avoids stale sessions after login or revocation.
      const raw = await command(["EVAL", "return redis.call('GET',KEYS[1])", "1", key]);
      const identity: ReturnType<typeof newIdentity> = raw === null ? newIdentity() : JSON.parse(raw);
      const commit = async () => {
        if (
          write &&
          (await command(["EVAL", compareAndSet, "1", key, raw ?? "", JSON.stringify(identity)])) !== 1
        )
          throw new Conflict();
      };
      try {
        return await identityContext.run({ identity, commit }, operation);
      } catch (error) {
        if (!(error instanceof Conflict)) throw error;
      }
    }
    return problem(503, "SESSION_STORE_BUSY", "Please retry the request");
  } catch (error) {
    if (error instanceof StoreUnavailable) return unavailable();
    throw error;
  }
}
