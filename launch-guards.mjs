// Next sets NODE_ENV during production builds and server startup.
export function guardProductionFlags() {
  if (process.env.NODE_ENV !== "production") return;
  const flags = ["NEXT_PUBLIC_USE_MOCKS", "NEXT_PUBLIC_MOCK_AREAS", "ADMIN_REAL_GROUPS"];
  const enabled = flags.filter((name) => {
    const value = process.env[name]?.trim();
    return value && value !== "0";
  });
  if (enabled.length) throw new Error("Production forbids mock configuration: " + enabled.join(", "));
}
