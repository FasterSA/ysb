import { prisma, Prisma, type UserStatus } from "@ysb/db";
import { audit } from "../audit";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { notify } from "../notify";
import { PERMISSIONS, type PermissionKey } from "../permissions";
import { assertCan, requireActor, type Actor } from "../rbac";
import { csv } from "../util";
import { contactSchema, parse, profileSchema } from "../validation";
import { rateLimit } from "../ratelimit";

// ───────── Member self-service ─────────

export async function myProfile(actor: Actor) {
  return prisma.profile.findUniqueOrThrow({ where: { userId: actor.id }, include: { district: true, institution: true, user: { select: { email: true, founder: true, mentor: true, investor: true, emailVerifiedAt: true } } } });
}

export async function updateMyProfile(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(profileSchema, input);
  const me = await prisma.profile.findUniqueOrThrow({ where: { userId: actor.id } });
  let divisionId: string | null = null;
  if (v.districtId) {
    const d = await prisma.district.findUnique({ where: { id: v.districtId } });
    if (!d) throw new ValidationError({ districtId: "Choose a district" });
    divisionId = d.divisionId;
  }
  let upazilaId: string | null = null;
  if (v.upazila && v.districtId) {
    const u = await prisma.upazila.upsert({ where: { districtId_name: { districtId: v.districtId, name: v.upazila } }, create: { districtId: v.districtId, name: v.upazila }, update: {} });
    upazilaId = u.id;
  }
  await prisma.profile.update({
    where: { userId: actor.id },
    data: {
      fullName: v.fullName,
      headline: v.headline ?? null,
      bio: v.bio ?? null,
      districtId: v.districtId ?? null,
      divisionId,
      upazilaId,
      education: v.education ?? null,
      languages: v.languages,
      skills: v.skills,
      interests: v.interests,
      website: v.website ?? null,
      linkedin: v.linkedin ?? null,
      // Minors can never make their profile public or appear in the directory.
      visibility: me.isMinor ? "PRIVATE" : v.visibility,
      showInDirectory: me.isMinor ? false : v.showInDirectory,
      showConnections: v.showConnections,
      onboardedAt: me.onboardedAt ?? new Date(),
    },
  });
  if (v.founderType || v.ventureStage || v.availability) {
    await prisma.founder.upsert({
      where: { userId: actor.id },
      create: { userId: actor.id, founderType: v.founderType ?? "Founder", ventureStage: v.ventureStage ?? "IDEA", availability: v.availability ?? "open", openToCofounder: v.openToCofounder },
      update: { founderType: v.founderType ?? undefined, ventureStage: v.ventureStage ?? undefined, availability: v.availability ?? undefined, openToCofounder: v.openToCofounder },
    });
  }
}

export async function setProfilePhoto(actorIn: Actor | null, key: string) {
  const actor = requireActor(actorIn);
  await prisma.profile.update({ where: { userId: actor.id }, data: { photoKey: key } });
}

export async function updateNotificationPrefs(actorIn: Actor | null, prefs: Record<string, boolean>) {
  const actor = requireActor(actorIn);
  const allowed = ["connections", "events", "mentorship", "awards", "opportunities", "announcements", "email"] as const;
  const data = Object.fromEntries(allowed.filter((k) => k in prefs).map((k) => [k, !!prefs[k]]));
  await prisma.notificationPreference.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...data }, update: data });
}

export async function myNotifications(actor: Actor, take = 50) {
  return prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take });
}
export const unreadCount = (userId: string) => prisma.notification.count({ where: { userId, readAt: null } });
export async function markNotificationsRead(actorIn: Actor | null, id?: string) {
  const actor = requireActor(actorIn);
  await prisma.notification.updateMany({ where: { userId: actor.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
}

/** Data export (privacy right) — returns a JSON of the member's own data. */
export async function exportMyData(actor: Actor) {
  const data = await prisma.user.findUniqueOrThrow({
    where: { id: actor.id },
    select: {
      email: true,
      createdAt: true,
      profile: true,
      founder: true,
      mentor: true,
      investor: true,
      businessesOwned: true,
      registrations: true,
      certificates: true,
      notifications: true,
      savedItems: true,
      ideas: true,
      nominationsMade: true,
    },
  });
  await audit({ actor, action: "privacy.export", summary: "Member exported own data" });
  return data;
}

export async function requestAccountDeletion(actorIn: Actor | null) {
  const actor = requireActor(actorIn);
  await prisma.user.update({ where: { id: actor.id }, data: { status: "DEACTIVATED", deletedAt: new Date() } });
  await prisma.profile.update({ where: { userId: actor.id }, data: { showInDirectory: false, visibility: "PRIVATE" } });
  await prisma.session.deleteMany({ where: { userId: actor.id } });
  await audit({ actor, action: "privacy.delete_request", summary: "Member deactivated account and requested deletion" });
}

// ───────── Contact inquiries ─────────

export async function submitInquiry(input: unknown, ctx: { ip?: string; userId?: string }) {
  await rateLimit(`contact:${ctx.ip ?? "unknown"}`, 8, 3600);
  const v = parse(contactSchema, input);
  const row = await prisma.contactInquiry.create({ data: { type: v.type, name: v.name, email: v.email, phone: v.phone, organisation: v.organisation, subject: v.subject, message: v.message, userId: ctx.userId } });
  if (v.type === "SAFEGUARDING") {
    const handlers = await prisma.user.findMany({ where: { status: "ACTIVE", roles: { some: { role: { permissions: { some: { permission: { key: "safeguarding.handle" } } } } } } }, select: { id: true } });
    for (const h of handlers) await notify(h.id, "safety", "Safeguarding concern received", `New safeguarding inquiry: ${v.subject}`, "/inquiries");
    await audit({ action: "safeguarding.inquiry", summary: "Safeguarding inquiry received", targetType: "inquiry", targetId: row.id });
  }
  return row;
}

export async function adminInquiries(actor: Actor, f: { type?: string; status?: string }) {
  assertCan(actor, "inquiries.handle");
  const canSafe = actor.permissions.has("safeguarding.handle");
  return prisma.contactInquiry.findMany({
    where: {
      ...(f.type ? { type: f.type as "GENERAL" } : {}),
      ...(f.status ? { status: f.status as "NEW" } : { status: { in: ["NEW", "IN_PROGRESS"] } }),
      ...(canSafe ? {} : { type: { not: "SAFEGUARDING" } }),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function updateInquiry(actor: Actor, id: string, status: "NEW" | "IN_PROGRESS" | "RESOLVED" | "CLOSED", note?: string) {
  const i = await prisma.contactInquiry.findUniqueOrThrow({ where: { id } });
  assertCan(actor, i.type === "SAFEGUARDING" ? "safeguarding.handle" : "inquiries.handle");
  await prisma.contactInquiry.update({ where: { id }, data: { status, internalNote: note?.slice(0, 2000) ?? i.internalNote, assigneeId: actor.id } });
  await audit({ actor, action: "inquiry.update", summary: `Inquiry “${i.subject}” → ${status}`, targetType: "inquiry", targetId: id });
}

// ───────── Admin: members ─────────

export async function adminListMembers(actor: Actor, f: { q?: string; role?: string; status?: string; district?: string; page?: string | number }) {
  assertCan(actor, "members.view");
  const page = Math.max(1, Number(f.page) || 1);
  const where: Prisma.UserWhereInput = {
    ...(f.status ? { status: f.status as UserStatus } : { deletedAt: null }),
    ...(f.role ? { roles: { some: { role: { key: f.role } } } } : {}),
    ...(f.district ? { profile: { districtId: f.district } } : {}),
    ...(f.q ? { OR: [{ email: { contains: f.q, mode: "insensitive" } }, { profile: { fullName: { contains: f.q, mode: "insensitive" } } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * 25,
      take: 25,
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, status: true, createdAt: true, lastLoginAt: true, profile: { select: { fullName: true, isMinor: true, verificationStatus: true, district: { select: { name: true } } } }, roles: { include: { role: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  const sensitive = actor.permissions.has("members.sensitive");
  // Mask minors' emails for staff without the sensitive-data permission.
  const masked = items.map((u) => (u.profile?.isMinor && !sensitive ? { ...u, email: u.email.replace(/^(.).*(@.*)$/, "$1•••$2") } : u));
  return { items: masked, total, page, pages: Math.max(1, Math.ceil(total / 25)) };
}

export async function adminGetMember(actor: Actor, id: string) {
  assertCan(actor, "members.view");
  const u = await prisma.user.findUnique({
    where: { id },
    include: {
      profile: { include: { district: true, institution: true } },
      roles: { include: { role: true } },
      founder: true,
      mentor: true,
      investor: true,
      businessesOwned: { where: { deletedAt: null }, select: { id: true, name: true, verificationStatus: true } },
      reportsAgainst: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  if (!u) throw new NotFoundError("Member");
  const sensitive = actor.permissions.has("members.sensitive");
  const { passwordHash: _p, totpSecret: _t, ...safe } = u;
  if (u.profile?.isMinor && !sensitive && safe.profile) {
    safe.profile = { ...safe.profile, guardianEmail: "(restricted)", guardianName: "(restricted)", phone: null, dateOfBirth: null };
    safe.email = u.email.replace(/^(.).*(@.*)$/, "$1•••$2");
  }
  return safe;
}

export async function adminEditMember(actor: Actor, id: string, input: { fullName?: string; headline?: string; showInDirectory?: boolean }) {
  assertCan(actor, "members.edit");
  const data: Prisma.ProfileUpdateInput = {};
  if (input.fullName) data.fullName = input.fullName.slice(0, 120);
  if (input.headline !== undefined) data.headline = input.headline.slice(0, 160) || null;
  if (input.showInDirectory !== undefined) data.showInDirectory = input.showInDirectory;
  await prisma.profile.update({ where: { userId: id }, data });
  await audit({ actor, action: "members.edit", summary: "Edited member profile", targetType: "user", targetId: id, meta: input as Prisma.InputJsonValue });
}

export async function setMemberStatus(actor: Actor, id: string, status: UserStatus, reason?: string) {
  assertCan(actor, "members.status");
  if (id === actor.id) throw new AppError("You can't change your own account status");
  const target = await prisma.user.findUniqueOrThrow({ where: { id }, include: { roles: { include: { role: true } } } });
  if (target.roles.some((r) => r.role.key === "super_admin") && !actor.roles.some((r) => r.key === "super_admin")) throw new AppError("Only a Super Admin can change another Super Admin");
  await prisma.user.update({ where: { id }, data: { status, suspendedReason: status === "SUSPENDED" ? reason?.slice(0, 500) : null, ...(status === "ACTIVE" ? { deletedAt: null } : {}) } });
  if (status !== "ACTIVE") await prisma.session.deleteMany({ where: { userId: id } });
  await audit({ actor, action: "members.status", summary: `${target.email}: ${target.status} → ${status}${reason ? ` (${reason})` : ""}`, targetType: "user", targetId: id });
}

export async function setMemberRoles(actor: Actor, userId: string, roleKeys: string[]) {
  assertCan(actor, "roles.manage");
  const isSuper = actor.roles.some((r) => r.key === "super_admin");
  // Prevent unauthorized self-promotion: non-Super Admins cannot modify their own roles.
  if (userId === actor.id && !isSuper) throw new AppError("You can't modify your own roles", 403);
  const roles = await prisma.role.findMany({ where: { key: { in: roleKeys } }, include: { permissions: { include: { permission: true } } } });
  const current = await prisma.userRole.findMany({ where: { userId }, include: { role: true } });
  if (!isSuper && (roleKeys.includes("super_admin") || current.some((c) => c.role.key === "super_admin"))) throw new AppError("Only a Super Admin can grant or remove Super Admin", 403);
  if (!isSuper) {
    for (const r of roles) {
      for (const rp of r.permissions) {
        if (!actor.permissions.has(rp.permission.key)) throw new AppError(`Cannot assign role “${r.name}” because it grants permission “${rp.permission.key}” that you do not hold`, 403);
      }
    }
  }
  if (userId === actor.id && current.some((c) => c.role.key === "super_admin") && !roleKeys.includes("super_admin")) throw new AppError("You can't remove your own Super Admin role");
  // Only unscoped roles are edited here; scoped roles (club/region) are managed in Campus.
  const unscoped = current.filter((c) => !c.clubId && !c.districtId && !c.divisionId);
  const toRemove = unscoped.filter((c) => !roleKeys.includes(c.role.key));
  const toAdd = roles.filter((r) => !unscoped.some((c) => c.roleId === r.id));
  await prisma.$transaction([
    prisma.userRole.deleteMany({ where: { id: { in: toRemove.map((r) => r.id) } } }),
    ...toAdd.map((r) => prisma.userRole.create({ data: { userId, roleId: r.id, grantedById: actor.id } })),
  ]);
  await prisma.session.deleteMany({ where: { userId, app: "ADMIN" } }); // re-login to pick up new permissions
  await audit({ actor, action: "roles.assign", summary: `Roles changed: +[${toAdd.map((r) => r.key).join(", ")}] −[${toRemove.map((r) => r.role.key).join(", ")}]`, targetType: "user", targetId: userId });
  if (toAdd.length) await notify(userId, "application_status", "Your roles were updated", `New role(s): ${toAdd.map((r) => r.name).join(", ")}.`, "/dashboard");
}

export async function listRoles(actor: Actor) {
  assertCan(actor, "members.view");
  return prisma.role.findMany({ orderBy: [{ isStaff: "desc" }, { name: "asc" }], include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } } });
}

export async function saveRole(actor: Actor, id: string | null, input: { key?: string; name: string; description?: string; isStaff?: boolean; permissions: string[] }) {
  assertCan(actor, "roles.manage");
  const isSuper = actor.roles.some((r) => r.key === "super_admin");
  const perms = input.permissions.filter((p): p is PermissionKey => p in PERMISSIONS);
  // Privilege-escalation guard (Audit B1): non-Super Admins may only grant permissions they hold.
  if (!isSuper) {
    const disallowed = perms.filter((p) => !actor.permissions.has(p));
    if (disallowed.length) throw new AppError(`You cannot grant permissions you do not hold: ${disallowed.join(", ")}`, 403);
  }
  const permRows = await prisma.permission.findMany({ where: { key: { in: perms } } });
  if (id) {
    const role = await prisma.role.findUniqueOrThrow({ where: { id } });
    if (role.key === "super_admin") throw new AppError("The Super Admin role always has every permission");
    await prisma.$transaction([
      prisma.role.update({ where: { id }, data: { name: input.name.slice(0, 80), description: input.description?.slice(0, 300), isStaff: input.isStaff ?? role.isStaff } }),
      prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      prisma.rolePermission.createMany({ data: permRows.map((p) => ({ roleId: id, permissionId: p.id })) }),
    ]);
    await prisma.session.deleteMany({ where: { app: "ADMIN", user: { roles: { some: { roleId: id } } } } });
    await audit({ actor, action: "roles.update", summary: `Updated role ${role.name}: ${perms.length} permissions`, targetType: "role", targetId: id, meta: { permissions: perms } });
    return;
  }
  const key = (input.key || input.name).toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40);
  if (await prisma.role.findUnique({ where: { key } })) throw new ValidationError({ name: "A role with this name already exists" });
  const role = await prisma.role.create({ data: { key, name: input.name.slice(0, 80), description: input.description?.slice(0, 300), isStaff: input.isStaff ?? true, permissions: { create: permRows.map((p) => ({ permissionId: p.id })) } } });
  await audit({ actor, action: "roles.create", summary: `Created custom role ${role.name}`, targetType: "role", targetId: role.id, meta: { permissions: perms } });
}

export async function duplicateRole(actor: Actor, id: string) {
  assertCan(actor, "roles.manage");
  const src = await prisma.role.findUniqueOrThrow({ where: { id }, include: { permissions: { include: { permission: true } } } });
  const key = `${src.key}_copy_${Date.now().toString(36)}`.slice(0, 40);
  const perms = src.permissions.map((p) => p.permission.key);
  await saveRole(actor, null, { key, name: `${src.name} (copy)`, description: src.description ?? undefined, isStaff: src.isStaff, permissions: perms });
}

export async function setRoleDisabled(actor: Actor, id: string, disabled: boolean) {
  assertCan(actor, "roles.manage");
  const role = await prisma.role.findUniqueOrThrow({ where: { id } });
  if (role.key === "super_admin") throw new AppError("The Super Admin role cannot be disabled");
  await prisma.role.update({ where: { id }, data: { disabled } });
  if (disabled) await prisma.session.deleteMany({ where: { app: "ADMIN", user: { roles: { some: { roleId: id } } } } });
  await audit({ actor, action: "roles.toggle", summary: `${disabled ? "Disabled" : "Enabled"} role ${role.name}`, targetType: "role", targetId: id });
}

export async function listStaffAccounts(actor: Actor) {
  assertCan(actor, "members.view");
  return prisma.user.findMany({
    where: { deletedAt: null, roles: { some: { role: { isStaff: true } } } },
    orderBy: { createdAt: "desc" },
    include: {
      profile: { select: { fullName: true } },
      roles: { include: { role: { select: { id: true, key: true, name: true, isStaff: true, disabled: true } } } },
      _count: { select: { sessions: true } },
    },
  });
}

export async function createStaffAccount(actor: Actor, input: { email: string; fullName: string; roleKey: string }) {
  assertCan(actor, "roles.manage");
  const email = String(input.email ?? "").trim().toLowerCase();
  const fullName = String(input.fullName ?? "").trim().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError({ email: "Enter a valid email address" });
  if (fullName.length < 2) throw new ValidationError({ fullName: "Enter the staff member's full name" });
  if (await prisma.user.findUnique({ where: { email } })) throw new ValidationError({ email: "An account with this email already exists" });
  const role = await prisma.role.findUnique({ where: { key: input.roleKey }, include: { permissions: { include: { permission: true } } } });
  if (!role || !role.isStaff) throw new ValidationError({ roleKey: "Choose a staff role" });
  const isSuper = actor.roles.some((r) => r.key === "super_admin");
  if (!isSuper && role.key === "super_admin") throw new AppError("Only a Super Admin can create another Super Admin", 403);
  if (!isSuper) {
    for (const rp of role.permissions) if (!actor.permissions.has(rp.permission.key)) throw new AppError(`Cannot grant role “${role.name}”`, 403);
  }
  const { hashPassword } = await import("../auth");
  const { randomToken } = await import("../crypto");
  const { slugify, uniqueSlug } = await import("../util");
  const tempPassword = `YSB-${randomToken(9)}`;
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(tempPassword),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          slug: await uniqueSlug(slugify(fullName), (s) => prisma.profile.findUnique({ where: { slug: s } }).then(Boolean)),
          fullName,
          visibility: "PRIVATE",
          showInDirectory: false,
          primaryRole: "staff",
        },
      },
      notificationPref: { create: {} },
      roles: { create: { roleId: role.id, grantedById: actor.id } },
    },
  });
  await audit({ actor, action: "staff.create", summary: `Created staff account ${email} with role ${role.name}`, targetType: "user", targetId: user.id });
  return { userId: user.id, email, tempPassword, roleName: role.name };
}

export async function deleteRole(actor: Actor, id: string) {
  assertCan(actor, "roles.manage");
  const r = await prisma.role.findUniqueOrThrow({ where: { id }, include: { _count: { select: { users: true } } } });
  if (r.isSystem) throw new AppError("System roles can't be deleted");
  if (r._count.users) throw new AppError("Remove this role from all members first");
  await prisma.role.delete({ where: { id } });
  await audit({ actor, action: "roles.delete", summary: `Deleted role ${r.name}`, targetType: "role", targetId: id });
}

export async function exportMembersCsv(actor: Actor) {
  assertCan(actor, "reports.export");
  const sensitive = actor.permissions.has("members.sensitive");
  const users = await prisma.user.findMany({ where: { deletedAt: null }, include: { profile: { include: { district: { include: { division: true } } } }, roles: { include: { role: true } } }, orderBy: { createdAt: "asc" } });
  await audit({ actor, action: "export.members", summary: `Exported ${users.length} members (CSV)` });
  return csv([
    ["Name", "Email", "Roles", "Division", "District", "Status", "Verification", "Under 18", "Joined"],
    ...users.map((u) => [
      u.profile?.fullName,
      u.profile?.isMinor && !sensitive ? "(restricted)" : u.email,
      u.roles.map((r) => r.role.key).join("|"),
      u.profile?.district?.division.name,
      u.profile?.district?.name,
      u.status,
      u.profile?.verificationStatus,
      u.profile?.isMinor ? "yes" : "no",
      u.createdAt,
    ]),
  ]);
}

export async function auditLog(actor: Actor, f: { q?: string; action?: string; page?: string | number }) {
  assertCan(actor, "audit.view");
  const page = Math.max(1, Number(f.page) || 1);
  const where: Prisma.AuditLogWhereInput = {
    ...(f.action ? { action: { startsWith: f.action } } : {}),
    ...(f.q ? { OR: [{ summary: { contains: f.q, mode: "insensitive" } }, { actorEmail: { contains: f.q, mode: "insensitive" } }, { action: { contains: f.q, mode: "insensitive" } }, { targetId: f.q }] } : {}),
  };
  const [items, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50 }), prisma.auditLog.count({ where })]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / 50)) };
}

export async function exportAuditCsv(actor: Actor) {
  assertCan(actor, "audit.view");
  assertCan(actor, "reports.export");
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50000 });
  await audit({ actor, action: "export.audit", summary: `Exported audit log (${rows.length} rows)` });
  return csv([["Time", "Actor", "Action", "Summary", "Target type", "Target id", "IP"], ...rows.map((r) => [r.createdAt, r.actorEmail, r.action, r.summary, r.targetType, r.targetId, r.ip])]);
}
