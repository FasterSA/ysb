import { learning } from "@ysb/core";
import { api, sp } from "@/lib/api";
export const GET = api(async ({ req }) => learning.listCourses(sp(req)));
