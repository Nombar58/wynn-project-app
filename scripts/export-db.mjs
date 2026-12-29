#!/usr/bin/env node
/**
 * Export the database into import-ready SQL files for a hosting MySQL/MariaDB.
 *
 *   node scripts/export-db.mjs            (uses DATABASE_URL from .env)
 *   MYSQLDUMP="C:/path/to/mysqldump.exe" node scripts/export-db.mjs
 *
 * Writes:
 *   deploy/database/wynn_sales_full.sql   all tables + all current data (git-ignored: real data & password hashes)
 *   deploy/database/schema_with_starter.sql   empty tables + migration history + companies/targets + one admin
 *
 * Fixes applied so the files import cleanly on a Linux host:
 *   - table names restored to the Prisma casing (`Job`, not `job`) — Windows MySQL lowercases them,
 *     Linux MySQL is case-sensitive and the app would not find the tables
 *   - no CREATE DATABASE / USE (import into whatever database the host gives you)
 *   - collation utf8mb4_0900_ai_ci → utf8mb4_unicode_ci and no DEFINER / GTID lines (MariaDB & MySQL 5.7 friendly)
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const OUT = "deploy/database";
const MODELS = ["User", "Company", "Target", "Customer", "ProductGroup", "Job", "Milestone", "BillingInstallment", "Quotation", "Issue", "Activity", "Notification", "AppState"];

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (!existsSync(".env")) throw new Error("DATABASE_URL not set and no .env file");
  const line = readFileSync(".env", "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL missing in .env");
  return line.slice("DATABASE_URL=".length).replace(/^["']|["']$/g, "");
}

const url = new URL(databaseUrl());
const db = url.pathname.replace(/^\//, "");
const bin = process.env.MYSQLDUMP || "mysqldump";
const base = [
  `-h${url.hostname}`,
  `-P${url.port || 3306}`,
  `-u${decodeURIComponent(url.username)}`,
  "--single-transaction",
  "--skip-lock-tables",
  "--no-tablespaces",
  "--set-gtid-purged=OFF",
  "--skip-triggers",
  "--default-character-set=utf8mb4",
  "--hex-blob",
  "--column-statistics=0",
];
const env = { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) };

function dump(args) {
  const r = spawnSync(bin, [...base, ...args], { env, encoding: "utf8", maxBuffer: 1 << 30 });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    // older mysqldump builds reject --column-statistics; retry without it
    if (/column-statistics/.test(r.stderr)) {
      const i = base.indexOf("--column-statistics=0");
      base.splice(i, 1);
      return dump(args);
    }
    throw new Error(r.stderr);
  }
  return r.stdout;
}

function fix(sql) {
  let s = sql
    .replace(/\/\*!50013 DEFINER=[^*]*\*\/\s*/g, "")
    .replace(/^SET @@GLOBAL\.GTID_PURGED.*$/gm, "")
    .replace(/^SET @@SESSION\.SQL_LOG_BIN.*$/gm, "")
    .replace(/utf8mb4_0900_ai_ci/g, "utf8mb4_unicode_ci");
  for (const m of MODELS) s = s.replaceAll("`" + m.toLowerCase() + "`", "`" + m + "`");
  return s;
}

const header = (title) => `-- ${title}
-- Generated ${new Date().toISOString()} by scripts/export-db.mjs from database \`${db}\`
-- Import into an EMPTY database on the host (phpMyAdmin → Import, or: mysql -u USER -p DBNAME < file.sql)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
`;
const footer = "\nSET FOREIGN_KEY_CHECKS = 1;\n";

// 1) full copy of current data
const full = fix(dump([db]));
writeFileSync(`${OUT}/wynn_sales_full.sql`, header("Wynn Sales Tracker — FULL database (structure + all data)") + full + footer);

// 2) empty structure + migration history + starter rows + one admin
const structure = fix(dump(["--no-data", db]));
const migrations = fix(dump(["--no-create-info", db, "_prisma_migrations"]));
const starter = fix(dump(["--no-create-info", db, "company", "target", "productgroup"]));
const bcrypt = require("bcryptjs");
const hash = bcrypt.hashSync("changeme123", 10);
const admin = `
-- Initial administrator: admin@wynn.local / changeme123 (must change password on first login)
INSERT INTO \`User\` (\`id\`,\`name\`,\`initials\`,\`email\`,\`passwordHash\`,\`role\`,\`theme\`,\`active\`,\`mustChangePassword\`,\`createdAt\`)
VALUES ('admin0000000000000000001','ผู้ดูแลระบบ','MGR','admin@wynn.local','${hash}','MANAGEMENT','system',1,1,NOW(3));
`;
writeFileSync(
  `${OUT}/schema_with_starter.sql`,
  header("Wynn Sales Tracker — EMPTY database (structure + migration history + companies/targets + admin)") + structure + migrations + starter + admin + footer,
);

console.log(`wrote ${OUT}/wynn_sales_full.sql and ${OUT}/schema_with_starter.sql from \`${db}\``);
