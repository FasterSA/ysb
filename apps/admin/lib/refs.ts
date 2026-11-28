import { prisma } from "@ysb/db";
import { EVENT_TYPES, EVENT_TYPE_LABEL } from "@ysb/core";
export const eventTypes = EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABEL[t] }));
export const districtOpts = async () => (await prisma.district.findMany({ orderBy: { name: "asc" } })).map((d) => ({ value: d.id, label: d.name }));

/** Public address of a CMS page: system pages have their own routes, custom pages live under /p/. */
export const SYSTEM_PAGE_PATHS: Record<string, string> = { home: "/", about: "/about", programs: "/programs", trust: "/trust", campus: "/campus" };
export const pagePath = (slug: string) => SYSTEM_PAGE_PATHS[slug] ?? `/p/${slug}`;
