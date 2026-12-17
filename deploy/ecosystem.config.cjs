/* eslint-disable @typescript-eslint/no-require-imports */
// PM2 process file — keeps the app running and restarts it after crashes/reboots.
//   npm i -g pm2
//   pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
// Works in deploy/release (standalone bundle) and in a full checkout after `npm run build`:
// both have a server.js at their root.
const path = require("node:path");
const fs = require("node:fs");
const root = fs.existsSync(path.join(__dirname, "server.js")) ? __dirname : path.join(__dirname, "..");

module.exports = {
  apps: [
    {
      name: "wynn-sales",
      script: "server.js",
      cwd: root,
      instances: 1,
      exec_mode: "fork",
      env: { NODE_ENV: "production", PORT: process.env.PORT || 3000, HOSTNAME: "0.0.0.0" },
      max_memory_restart: "512M",
      time: true,
    },
  ],
};
