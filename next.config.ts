import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep production builds small for Render's 512MB free tier.
  productionBrowserSourceMaps: false,
  // Types and lint run separately with `npm run typecheck`.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  // The Cloud preview proxy forwards requests with its own Host header.
  allowedDevOrigins: ["72slygnhb8-3000.agent37.app", "*.agent37.app"],
};

export default nextConfig;
