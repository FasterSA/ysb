import { prisma } from "@ysb/db";
import { ForbiddenError, UnauthorizedError } from "./errors";
import type { PermissionKey } from "./permissions";

export type RoleGrant = { key: string; name: string; staff: boolean; divisionId: string | null; districtId: string | null; clubId: string | null };

export type Actor = {
  id: string;
  email: string;
  name: string;
  roles: RoleGrant[];
  permissions: Set<string>;
  isStaff: boolean;
  isMinor: boolean;
};

export async function loadActor(userId: string): Promise<Actor | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: { select: { fullName: true, isMinor: true } },
      roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
    },
  });
  if (!user || user.deletedAt || user.status === "SUSPENDED" || user.status === "DEACTIVATED") return null;
  const permissions = new Set<string>();
  const activeRoles = user.roles.filter((ur) => !ur.role.disabled);
  for (const ur of activeRoles) for (const rp of ur.role.permissions) permissions.add(rp.permission.key);
  return {
    id: user.id,
    email: user.email,
    name: user.profile?.fullName ?? user.email,
    isMinor: user.profile?.isMinor ?? false,
    roles: activeRoles.map((ur) => ({
      key: ur.role.key,
      name: ur.role.name,
      staff: ur.role.isStaff,
      divisionId: ur.divisionId,
      districtId: ur.districtId,
      clubId: ur.clubId,
    })),
    permissions,
    isStaff: activeRoles.some((r) => r.role.isStaff),
  };
}

export const can = (actor: Actor | null | undefined, p: PermissionKey) => !!actor && actor.permissions.has(p);
export const hasRole = (actor: Actor | null | undefined, key: string) => !!actor && actor.roles.some((r) => r.key === key);

export function requireActor(actor: Actor | null | undefined): Actor {
  if (!actor) throw new UnauthorizedError();
  return actor;
}

export function assertCan(actor: Actor | null | undefined, p: PermissionKey): Actor {
  const a = requireActor(actor);
  if (!a.permissions.has(p)) throw new ForbiddenError();
  return a;
}

/** Districts a coordinator may act on (district coordinators + divisional coordinators' districts). */
export async function scopedDistrictIds(actor: Actor): Promise<string[] | "all"> {
  if (actor.permissions.has("campus.manage")) return "all";
  const ids = new Set<string>();
  const divisionIds: string[] = [];
  for (const r of actor.roles) {
    if (r.key === "district_coordinator" && r.districtId) ids.add(r.districtId);
    if (r.key === "divisional_coordinator" && r.divisionId) divisionIds.push(r.divisionId);
  }
  if (divisionIds.length) {
    const ds = await prisma.district.findMany({ where: { divisionId: { in: divisionIds } }, select: { id: true } });
    ds.forEach((d) => ids.add(d.id));
  }
  return [...ids];
}
