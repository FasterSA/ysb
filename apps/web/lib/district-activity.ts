import { cache } from "react";
import { prisma } from "@ysb/db";
import { getGeo } from "./geo";

export type DistrictActivity = {
  id: string;
  name: string;
  nameBn: string;
  division: string;
  divisionId: string;
  founders: number;
  startups: number;
  clubs: number;
};

/**
 * Per-district counts of things a visitor can actually open: public adult founder profiles,
 * published startups and active campus clubs. Members under 18 and private profiles are never counted here.
 */
export const getDistrictActivity = cache(async () => {
  const [geo, founders, startups, clubs] = await Promise.all([
    getGeo(),
    prisma.profile.groupBy({
      by: ["districtId"],
      where: { districtId: { not: null }, isMinor: false, showInDirectory: true, visibility: "PUBLIC", user: { status: "ACTIVE", founder: { isNot: null } } },
      _count: { _all: true },
    }),
    prisma.business.groupBy({ by: ["districtId"], where: { districtId: { not: null }, deletedAt: null, isPublished: true, suspendedAt: null }, _count: { _all: true } }),
    prisma.club.findMany({ where: { status: "ACTIVE" }, select: { institution: { select: { districtId: true } } } }),
  ]);
  const f = new Map(founders.map((r) => [r.districtId!, r._count._all]));
  const s = new Map(startups.map((r) => [r.districtId!, r._count._all]));
  const c = new Map<string, number>();
  for (const cl of clubs) c.set(cl.institution.districtId, (c.get(cl.institution.districtId) ?? 0) + 1);
  const divName = new Map(geo.divisions.map((d) => [d.id, d.name]));
  const rows: DistrictActivity[] = geo.districts.map((d) => ({
    id: d.id,
    name: d.name,
    nameBn: d.nameBn,
    division: divName.get(d.divisionId) ?? "",
    divisionId: d.divisionId,
    founders: f.get(d.id) ?? 0,
    startups: s.get(d.id) ?? 0,
    clubs: c.get(d.id) ?? 0,
  }));
  return rows;
});

/** Active members per division (aggregate only — no individual is identifiable at this level). */
export const getMembersByDivision = cache(async () => {
  const [geo, rows] = await Promise.all([
    getGeo(),
    prisma.profile.groupBy({ by: ["districtId"], where: { districtId: { not: null }, user: { status: "ACTIVE", deletedAt: null } }, _count: { _all: true } }),
  ]);
  const byDistrict = new Map(rows.map((r) => [r.districtId!, r._count._all]));
  return geo.divisions.map((d) => ({ id: d.id, name: d.name, nameBn: d.nameBn, members: d.districts.reduce((a, x) => a + (byDistrict.get(x.id) ?? 0), 0) }));
});
