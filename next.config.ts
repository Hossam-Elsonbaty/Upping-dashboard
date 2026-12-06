import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async rewrites() {
    const apiUrl = process.env.API_URL;
    const beforeFiles = process.env.NEXT_PUBLIC_USE_MOCKS !== "1" && apiUrl
      ? [{ source: "/api/admin/v1/:path*", destination: new URL("/api/admin/v1/:path*", apiUrl).href }]
      : [];
    return { beforeFiles, afterFiles: [], fallback: [] };
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
};

export default config;
