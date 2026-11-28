import { campus } from "@ysb/core";
import { api, body } from "@/lib/api";
export const POST = api(async ({ req, actor }) => campus.submitCampusApplication(actor, await body(req)), { auth: true, limit: 10 });
