import { prisma } from "@ysb/db";
import { cache } from "react";
import { DIVISIONS_ORDER } from "@ysb/core";
export const getGeo = cache(async () => {
  const divisions = await prisma.division.findMany({ include: { districts: { orderBy: { name: "asc" } } } });
  divisions.sort((a, b) => DIVISIONS_ORDER.indexOf(a.id) - DIVISIONS_ORDER.indexOf(b.id));
  return { divisions, districts: divisions.flatMap((d) => d.districts) };
});
export const getCategories = cache(() => prisma.businessCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }));
