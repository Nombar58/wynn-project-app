/* eslint-disable @typescript-eslint/no-require-imports */
// Production entry point for hosts that start a Node app from a file
// (Plesk / cPanel "Node.js App", Passenger, PM2): Application Startup File = server.js
// Requires a build first:  npm install  →  npm run build
const { createServer } = require("node:http");
const { existsSync } = require("node:fs");
const path = require("node:path");
const next = require("next");

const dir = __dirname;
if (!existsSync(path.join(dir, ".next", "BUILD_ID"))) {
  console.error("No production build found. Run `npm run build` (Plesk: Run script → build) before starting.");
  process.exit(1);
}

const port = Number(process.env.PORT) || 3000;
const app = next({ dev: false, dir });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`Wynn Sales Tracker ready on port ${port}`);
  });
});
