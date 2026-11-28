import { awards } from "@ysb/core";
import { api, body } from "@/lib/api";
export const GET = api(async ({ actor }) => awards.myNominations(actor!), { auth: true });
export const POST = api(async ({ req, actor }) => awards.submitNomination(actor, await body(req)), { auth: true, limit: 20 });
