// Preserve the group resolver for installations migrating from ADMIN_REAL_GROUPS.
const apiGroups = {
  identity: ["auth", "staff"],
  catalog: ["products", "categories", "brands", "inventory", "media"],
  marketing: ["banners", "announcements", "offers", "promo-codes"],
  sales: ["orders", "customers", "reviews", "newsletter"],
  settings: ["settings", "cache"],
  audit: ["audit"],
  dashboard: ["dashboard"],
};
const adminAreas = Object.values(apiGroups).flat();

export function realAreas(input: string | undefined) {
  const areas = new Set<string>();
  for (const name of input?.split(",").map((s) => s.trim()).filter(Boolean) ?? []) {
    if (!Object.hasOwn(apiGroups, name)) throw new Error("Unknown ADMIN_REAL_GROUPS group: " + name);
    for (const area of apiGroups[name as keyof typeof apiGroups]) areas.add(area);
  }
  if (areas.size) for (const area of apiGroups.identity) areas.add(area);
  return [...areas];
}

export function mocksFromGroups(groups: string) {
  const live = realAreas(groups);
  return adminAreas.filter((area) => !live.includes(area)).join(",");
}

export const phaseTwoMocks = "orders,customers,reviews,newsletter,settings,staff,audit,dashboard";

export function liveAreas(input = process.env.NEXT_PUBLIC_MOCK_AREAS ?? "",
  allMocks = process.env.NEXT_PUBLIC_USE_MOCKS === "1") {
  if (allMocks || input.trim() === "all") return [];
  const mocks = new Set(input.split(",").map((area) => area.trim()).filter(Boolean));
  for (const area of mocks) {
    if (!adminAreas.includes(area)) throw new Error("Unknown NEXT_PUBLIC_MOCK_AREAS entry: " + area);
  }
  if (mocks.has("settings")) mocks.add("cache");
  const live = adminAreas.filter((area) => !mocks.has(area));
  if (live.length && mocks.has("auth")) throw new Error("Live areas require live auth");
  return live;
}

export function backendOrigin() {
  const url = new URL(process.env.API_URL || "https://localhost:7043");
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("API_URL must be an HTTPS origin");
  return url.origin;
}

export function mediaOrigin() {
  const url = new URL(process.env.NEXT_PUBLIC_MEDIA_URL || "https://media.example.com");
  if (url.protocol !== "https:") throw new Error("Media requires HTTPS");
  return url.origin;
}
