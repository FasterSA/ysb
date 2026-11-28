/**
 * Publishes pages, news and stories whose scheduled time has passed.
 * The website also does this on page views, so this only matters for quiet periods; run it every
 * minute or two. PM2 does that via the "ysb-scheduler" app in deploy/ecosystem.config.cjs, or use cron:
 *   * * * * * cd /srv/ysb && npx tsx packages/db/scripts/publish-scheduled.ts >> /var/log/ysb-scheduler.log 2>&1
 */
import "dotenv/config";
import { prisma } from "../src";
import { cms } from "../../core/src";

async function main() {
  const n = await cms.publishDue(true);
  if (n) console.log(`${new Date().toISOString()} published ${n} scheduled item${n === 1 ? "" : "s"}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
