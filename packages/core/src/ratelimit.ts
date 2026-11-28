import { prisma } from "@ysb/db";
import { RateLimitError } from "./errors";

/**
 * Fixed-window rate limiter stored in PostgreSQL so it works across processes (PM2 cluster).
 * Nginx `limit_req` provides an additional outer layer in production.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const now = new Date();
  const reset = new Date(now.getTime() + windowSec * 1000);
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket"("key","count","resetAt") VALUES (${key}, 1, ${reset})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."resetAt" < ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" < ${now} THEN ${reset} ELSE "RateLimitBucket"."resetAt" END
    RETURNING "count"`;
  if ((rows[0]?.count ?? 0) > limit) throw new RateLimitError();
}
