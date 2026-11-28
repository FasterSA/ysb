import { content } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async () => content.listNews({ take: 50 }));
