import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `npm run build:standalone` → self-contained upload bundle in deploy/release.
  // A normal `npm run build` is for `node server.js` / `npm start` (e.g. Plesk from git).
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  // Lint runs separately (npm run lint); hosting builds install without dev tools.
  eslint: { ignoreDuringBuilds: true },
  // Type-check app code only; tests need dev-only packages (vitest).
  typescript: { tsconfigPath: "tsconfig.build.json" },
};

export default nextConfig;
