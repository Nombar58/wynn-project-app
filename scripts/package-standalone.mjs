#!/usr/bin/env node
/**
 * After `next build` (output: "standalone"), copy what the standalone server needs next to it
 * and assemble an upload-ready folder: deploy/release/
 *
 *   deploy/release/server.js        ← start with:  node server.js   (PORT env sets the port)
 *   deploy/release/.next/static     ← JS/CSS
 *   deploy/release/public           ← logo etc.
 *   deploy/release/prisma           ← schema + migrations (for `npx prisma migrate deploy` on the host)
 *   deploy/release/ecosystem.config.cjs  ← PM2 config
 */
import { cpSync, existsSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

// next build with standalone output switched on (see next.config.ts)
const build = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NEXT_STANDALONE: "1" },
});
if (build.status !== 0) process.exit(build.status ?? 1);

const SRC = ".next/standalone";
const OUT = "deploy/release";
if (!existsSync(`${SRC}/server.js`)) {
  console.error("No .next/standalone/server.js — run `npm run build` first (next.config.ts must have output: 'standalone').");
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(SRC, OUT, { recursive: true, filter: (p) => !/[\\/]\.env/.test(p) }); // never ship local .env
cpSync(".next/static", `${OUT}/.next/static`, { recursive: true });
cpSync("public", `${OUT}/public`, { recursive: true });
cpSync("prisma/migrations", `${OUT}/prisma/migrations`, { recursive: true });
copyFileSync("prisma/schema.prisma", `${OUT}/prisma/schema.prisma`);
copyFileSync("deploy/ecosystem.config.cjs", `${OUT}/ecosystem.config.cjs`);
copyFileSync(".env.example", `${OUT}/.env.example`);
console.log(`Ready: ${OUT}/  → upload this folder, create .env from .env.example, then: node server.js  (or pm2 start ecosystem.config.cjs)`);
