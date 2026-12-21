import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir: process.env.REDEAL_DIST_DIR || ".next",
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default config;
