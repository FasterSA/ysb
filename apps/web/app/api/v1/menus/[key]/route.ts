import { content } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ params }) => content.getMenu(params.key));
