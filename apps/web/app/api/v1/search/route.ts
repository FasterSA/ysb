import { directory } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ req, actor }) => directory.globalSearch(actor, req.nextUrl.searchParams.get("q") ?? ""));
