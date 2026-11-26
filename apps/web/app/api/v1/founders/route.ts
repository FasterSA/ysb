import { directory } from "@ysb/core";
import { api, sp } from "@/lib/api";
export const GET = api(async ({ req, actor }) => directory.searchFounders(actor, sp(req)));
