import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export { Prisma, PrismaClient };
export type * from "@prisma/client";

const globalForPrisma = globalThis as unknown as { __ysbPrisma?: PrismaClient };

function getClient(): PrismaClient {
  if (globalForPrisma.__ysbPrisma) return globalForPrisma.__ysbPrisma;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const adapter = new PrismaPg({ connectionString: url, max: Number(process.env.DATABASE_POOL_MAX ?? 10) });
  const client = new PrismaClient({ adapter, log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
  if (process.env.NODE_ENV !== "production") globalForPrisma.__ysbPrisma = client;
  else globalForPrisma.__ysbPrisma = client;
  return client;
}

/**
 * Lazily initialized Prisma client proxy.
 * Prevents Next.js / Vercel build-time page-data collection from throwing when DATABASE_URL
 * is only injected at runtime, while still validating DATABASE_URL on first query.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    const val = Reflect.get(client, prop, receiver);
    return typeof val === "function" ? val.bind(client) : val;
  },
});
