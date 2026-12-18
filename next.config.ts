import { guardProductionFlags } from "./launch-guards.mjs";
import { validateLaunchEnvironment } from "./src/lib/launch-env";
import type { NextConfig } from "next";
import { mediaOrigin, backendOrigin, liveAreas, mocksFromGroups } from "./src/lib/api-routing";

const groups = process.env.ADMIN_REAL_GROUPS?.trim();
const legacyMocks = groups && process.env.NEXT_PUBLIC_MOCK_AREAS === undefined
  ? mocksFromGroups(groups) : undefined;

guardProductionFlags();

const config: NextConfig = {
  env: legacyMocks === undefined ? {} : { NEXT_PUBLIC_MOCK_AREAS: legacyMocks },
  images: { remotePatterns: [new URL(mediaOrigin() + "/**")] },
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    const areas = liveAreas(legacyMocks);
    if (!areas.length) return [];
    const origin = backendOrigin();
    const proxy = (source: string) => ({ source, destination: origin + source });
    return {
      beforeFiles: areas.map((area) => proxy("/api/admin/v1/" + area + "/:path*")),
      afterFiles: [],
      // The mock admin route takes precedence over this storefront and asset proxy.
      fallback: [proxy("/api/:path*")],
    };
  },
  async headers() {
    return [
      {
        source: "/api/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default function configure(phase: string) {
  validateLaunchEnvironment(phase);
  return config;
}
