import { business, directory } from "@ysb/core";
import { api, body, sp } from "@/lib/api";
export const GET = api(async ({ req }) => directory.searchStartups(sp(req)));
/** Register a business → saved as PENDING verification and queued for admin review. */
export const POST = api(async ({ req, actor }) => business.createBusiness(actor, await body(req)), { auth: true, limit: 30 });
