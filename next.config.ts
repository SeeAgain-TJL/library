import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off on purpose: almost every page depends on the session and
  // on server-side permission checks, so request-time (dynamic) rendering is the
  // simpler and safer model for this app. Pages that read cookies/headers are dynamic.
  cacheComponents: false,
  poweredByHeader: false,
  devIndicators: false, // Keep the local preview clear of the mobile navigation.
  ...(process.env.LIBRARY_STANDALONE === "1" ? { output: "standalone" } : {}),
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
