import { learning } from "@ysb/core";
import { api, sp } from "@/lib/api";
export const GET = api(async ({ req }) => learning.listOpportunities(sp(req)));
