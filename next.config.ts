import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server in .next/standalone (run with `node server.js`), easiest to upload to a host.
  output: "standalone",
  poweredByHeader: false,
  // Lint runs separately (npm run lint); hosting builds install without dev tools.
  eslint: { ignoreDuringBuilds: true },
  // Type-check app code only; tests need dev-only packages (vitest).
  typescript: { tsconfigPath: "tsconfig.build.json" },
};

export default nextConfig;
