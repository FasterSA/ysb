import { execSync } from "node:child_process";
/** Resets the test database, applies migrations and the base seed (no demo data). */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://ysb:ysb_dev_pw@localhost:5432/ysb_test?schema=public";
  const env = { ...process.env, DATABASE_URL: url, SEED_ADMIN_EMAIL: "root@test.local", SEED_ADMIN_PASSWORD: "RootPass!123" };
  execSync(`psql "${url.replace("?schema=public", "")}" -qc "DROP SCHEMA public CASCADE; CREATE SCHEMA public; CREATE EXTENSION IF NOT EXISTS pg_trgm;"`, { env, stdio: "inherit" });
  execSync("npx tsx packages/db/scripts/migrate.ts", { env, stdio: "inherit" });
  execSync("npx tsx packages/db/seed/index.ts", { env, stdio: "inherit" });
}
