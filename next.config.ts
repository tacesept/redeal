import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  logging: {
    incomingRequests: { ignore: [/^\/api\/auth\//, /^\/reset-password/] },
  },
  distDir: process.env.REDEAL_DIST_DIR || ".next",
  async headers() {
    return ["/api/auth/:path*", "/reset-password"].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "no-store" },
      ],
    }));
  },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default config;
