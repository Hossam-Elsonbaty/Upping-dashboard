import { guardProductionFlags } from "./launch-guards.mjs";
import { validateLaunchEnvironment } from "./src/lib/launch-env";
import type { NextConfig } from "next";
import { realAreas } from "./src/lib/api-routing";

guardProductionFlags();

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    const apiUrl = process.env.API_URL;
    const areas = realAreas(process.env.ADMIN_REAL_GROUPS);
    if (areas.length && !apiUrl) throw new Error("ADMIN_REAL_GROUPS requires API_URL");
    const paths =
      process.env.NEXT_PUBLIC_USE_MOCKS !== "1"
        ? ["/api/admin/v1/:path*"]
        : areas.map((area) => "/api/admin/v1/" + area + "/:path*");
    const beforeFiles = apiUrl
      ? paths.map((source) => ({ source, destination: new URL(source, apiUrl).href }))
      : [];
    return { beforeFiles, afterFiles: [], fallback: [] };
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
