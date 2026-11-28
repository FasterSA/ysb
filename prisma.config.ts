import "dotenv/config";
import path from "node:path";
import { defineConfig } from "prisma/config";
import { PrismaPg } from "@prisma/adapter-pg";

// Uses the JS (driver-adapter) engine for both runtime and migrations,
// so no native Prisma engine binaries are needed on the server.
export default defineConfig({
  experimental: { adapter: true },
  engine: "js",
  schema: path.join("packages", "db", "prisma", "schema.prisma"),
  migrations: { path: path.join("packages", "db", "prisma", "migrations"), seed: "tsx packages/db/seed/index.ts" },
  async adapter() {
    return new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  },
});
