import { execSync } from "node:child_process";
import pg from "pg";

/**
 * Resets the test database, applies migrations and the base seed (no demo data).
 * Uses the `pg` driver (no `psql` binary needed) and creates the test database if it is missing.
 */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://ysb:ysb_dev_pw@localhost:5432/ysb_test?schema=public";
  const env = { ...process.env, DATABASE_URL: url, SEED_ADMIN_EMAIL: "root@test.local", SEED_ADMIN_PASSWORD: "RootPass!123", SEED_DEMO: "" };
  const target = new URL(url);
  const dbName = target.pathname.replace(/^\//, "");
  if (!/^[a-z0-9_]+$/i.test(dbName) || !/test/i.test(dbName)) throw new Error(`Refusing to reset "${dbName}": the test database name must contain "test"`);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  admin.search = "";
  const a = new pg.Client({ connectionString: admin.toString() });
  await a.connect();
  const exists = await a.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (!exists.rowCount) await a.query(`CREATE DATABASE "${dbName}"`);
  await a.end();
  const c = new pg.Client({ connectionString: url.replace("?schema=public", "") });
  await c.connect();
  await c.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public; CREATE EXTENSION IF NOT EXISTS pg_trgm;");
  await c.end();
  execSync("npx tsx packages/db/scripts/migrate.ts", { env, stdio: "inherit" });
  execSync("npx tsx packages/db/seed/index.ts", { env, stdio: "inherit" });
}
