/**
 * Minimal migration runner compatible with Prisma's `_prisma_migrations` table.
 * Applies packages/db/prisma/migrations/<name>/migration.sql in order, each in a transaction.
 * Use it where Prisma's native schema engine can't be downloaded; `prisma migrate deploy`
 * can take over later because it reads the same table.
 */
import "dotenv/config";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import pg from "pg";

const dir = path.resolve(__dirname, "../prisma/migrations");

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`).catch(() => undefined);
  await client.query(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    id VARCHAR(36) PRIMARY KEY, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ,
    migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0)`);
  const applied = new Set(
    (await client.query(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`)).rows.map((r) => r.migration_name),
  );
  const names = readdirSync(dir).filter((n) => existsSync(path.join(dir, n, "migration.sql"))).sort();
  for (const name of names) {
    if (applied.has(name)) continue;
    const sql = readFileSync(path.join(dir, name, "migration.sql"), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const id = randomUUID();
    process.stdout.write(`Applying ${name} … `);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        `INSERT INTO "_prisma_migrations"(id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1,$2,$3,now(),1)`,
        [id, checksum, name],
      );
      await client.query("COMMIT");
      console.log("done");
    } catch (e) {
      await client.query("ROLLBACK");
      console.error("failed");
      throw e;
    }
  }
  await client.end();
  console.log("Migrations up to date.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
