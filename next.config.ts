import type { NextConfig } from "next";
import { securityHeaders, type HeaderEnv } from "./lib/security/headers";

const headerEnv: HeaderEnv = process.env.NODE_ENV === "development" ? "development" : "production";

const nextConfig: NextConfig = {
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(headerEnv),
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          ...securityHeaders(headerEnv),
        ],
      },
    ];
  },
};

export default nextConfig;
