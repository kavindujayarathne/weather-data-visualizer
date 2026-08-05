import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Lets phones/tablets on the LAN load /_next/* from `next dev`. Dev only.
  allowedDevOrigins: ["192.168.1.*"],
};

export default nextConfig;
