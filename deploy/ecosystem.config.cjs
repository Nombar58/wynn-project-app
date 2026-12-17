// PM2 process file — keeps the app running and restarts it after crashes/reboots.
//   npm i -g pm2
//   pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
// Works both inside deploy/release (standalone) and in a full checkout (set APP_MODE=next).
const standalone = process.env.APP_MODE !== "next";

module.exports = {
  apps: [
    {
      name: "wynn-sales",
      script: standalone ? "server.js" : "node_modules/next/dist/bin/next",
      args: standalone ? undefined : "start",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      env: { NODE_ENV: "production", PORT: process.env.PORT || 3000, HOSTNAME: "0.0.0.0" },
      max_memory_restart: "512M",
      time: true,
    },
  ],
};
