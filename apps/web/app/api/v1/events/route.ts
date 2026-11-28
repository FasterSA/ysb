import { events } from "@ysb/core";
import { api, sp } from "@/lib/api";
export const GET = api(async ({ req }) => events.listEvents(sp(req)));
