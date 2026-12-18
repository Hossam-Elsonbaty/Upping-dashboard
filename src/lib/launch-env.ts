import type { NextConfig } from "next";

export function validateLaunchEnvironment(phase: string) {
  if (phase !== "phase-production-build" && phase !== "phase-production-server") return;
  if (process.env.NEXT_PUBLIC_USE_MOCKS === "1" || process.env.NEXT_PUBLIC_MOCK_AREAS?.trim() ||
      process.env.ADMIN_REAL_GROUPS?.trim()) {
    throw new Error("Production dashboard requires live API routing. Clear mock flags.");
  }
  for (const name of ["API_URL", "PROXY_SHARED_SECRET", "NEXT_PUBLIC_STOREFRONT_URL", "NEXT_PUBLIC_MEDIA_URL", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"]) {
    if (!process.env[name]?.trim()) throw new Error("Missing production environment variable " + name);
  }
}

