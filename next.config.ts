import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server in .next/standalone (run with `node server.js`), easiest to upload to a host.
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
