import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The Cloud preview proxy forwards requests with its own Host header.
  allowedDevOrigins: ["72slygnhb8-3000.agent37.app", "*.agent37.app"],
};

export default nextConfig;
