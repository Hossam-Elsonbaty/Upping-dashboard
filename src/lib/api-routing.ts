// Auth and staff share the identity store. Settings and cache share store configuration.
export const apiGroups = {
  identity: ["auth", "staff"],
  catalog: ["products", "categories", "brands", "inventory", "media"],
  marketing: ["banners", "announcements", "offers", "promo-codes"],
  sales: ["orders", "customers", "reviews", "newsletter"],
  settings: ["settings", "cache"],
  audit: ["audit"],
  dashboard: ["dashboard"],
} as const;
export function realAreas(input: string | undefined) {
  const names =
    input
      ?.split(",")
      .map((x) => x.trim())
      .filter(Boolean) ?? [];
  const areas = new Set<string>();
  for (const name of names) {
    if (!Object.hasOwn(apiGroups, name)) throw new Error("Unknown ADMIN_REAL_GROUPS group: " + name);
    for (const area of apiGroups[name as keyof typeof apiGroups]) areas.add(area);
  }
  if (areas.size) for (const area of apiGroups.identity) areas.add(area);
  return [...areas];
}
