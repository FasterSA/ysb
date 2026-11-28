import { mentorship } from "@ysb/core";
import { api, body } from "@/lib/api";
export const POST = api(async ({ req, actor, params }) => mentorship.requestMentorship(actor, params.id, await body(req)), { auth: true, limit: 20 });
