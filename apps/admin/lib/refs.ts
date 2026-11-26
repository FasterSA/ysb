import { prisma } from "@ysb/db";
import { EVENT_TYPES, EVENT_TYPE_LABEL } from "@ysb/core";
export const eventTypes = EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABEL[t] }));
export const districtOpts = async () => (await prisma.district.findMany({ orderBy: { name: "asc" } })).map((d) => ({ value: d.id, label: d.name }));
