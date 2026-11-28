import { prisma, type SavedItemType } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { rateLimit } from "../ratelimit";
import { assertCan, requireActor, type Actor } from "../rbac";
import { collaborationSchema, parse, reportSchema } from "../validation";

async function targetUser(userId: string) {
  const u = await prisma.user.findFirst({ where: { id: userId, status: "ACTIVE", deletedAt: null }, include: { profile: true } });
  if (!u) throw new NotFoundError("Member");
  return u;
}

/** Safeguarding: adults cannot initiate private contact with members under 18. */
function assertContactAllowed(actor: Actor, target: { profile: { isMinor: boolean } | null }) {
  if (target.profile?.isMinor && !actor.isMinor) throw new ForbiddenError("For safeguarding, adults can't send private requests to members under 18.");
}

export async function follow(actorIn: Actor | null, targetId: string) {
  const actor = requireActor(actorIn);
  if (targetId === actor.id) throw new AppError("You can't follow yourself");
  const t = await targetUser(targetId);
  if (t.profile?.isMinor) throw new ForbiddenError("This profile can't be followed");
  await prisma.follow.upsert({ where: { followerId_targetId: { followerId: actor.id, targetId } }, create: { followerId: actor.id, targetId }, update: {} });
}

export async function unfollow(actorIn: Actor | null, targetId: string) {
  const actor = requireActor(actorIn);
  await prisma.follow.deleteMany({ where: { followerId: actor.id, targetId } });
}

export async function requestConnection(actorIn: Actor | null, targetId: string, message?: string) {
  const actor = requireActor(actorIn);
  await rateLimit(`connect:${actor.id}`, 30, 86400);
  if (targetId === actor.id) throw new AppError("You can't connect with yourself");
  const t = await targetUser(targetId);
  assertContactAllowed(actor, t);
  const existing = await prisma.connection.findFirst({ where: { OR: [{ requesterId: actor.id, addresseeId: targetId }, { requesterId: targetId, addresseeId: actor.id }] } });
  if (existing && existing.status !== "DECLINED" && existing.status !== "WITHDRAWN") throw new AppError(existing.status === "ACCEPTED" ? "You're already connected" : "A request is already pending");
  if (existing) await prisma.connection.delete({ where: { id: existing.id } });
  await prisma.connection.create({ data: { requesterId: actor.id, addresseeId: targetId, message: message?.slice(0, 500) } });
  await notify(targetId, "connection", "New connection request", `${actor.name} wants to connect.`, "/dashboard/network");
}

export async function respondConnection(actorIn: Actor | null, id: string, accept: boolean) {
  const actor = requireActor(actorIn);
  const c = await prisma.connection.findUniqueOrThrow({ where: { id } });
  if (c.addresseeId !== actor.id) throw new ForbiddenError();
  if (c.status !== "PENDING") throw new AppError("Already answered");
  await prisma.connection.update({ where: { id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() } });
  if (accept) await notify(c.requesterId, "connection", "Connection accepted", `${actor.name} accepted your connection request.`, "/dashboard/network");
}

export async function withdrawConnection(actorIn: Actor | null, id: string) {
  const actor = requireActor(actorIn);
  const c = await prisma.connection.findUniqueOrThrow({ where: { id } });
  if (c.requesterId !== actor.id && c.addresseeId !== actor.id) throw new ForbiddenError();
  if (c.status === "PENDING" && c.requesterId === actor.id) await prisma.connection.update({ where: { id }, data: { status: "WITHDRAWN" } });
  else await prisma.connection.delete({ where: { id } }); // remove connection
}

export async function sendCollaboration(actorIn: Actor | null, recipientId: string, input: unknown) {
  const actor = requireActor(actorIn);
  await rateLimit(`collab:${actor.id}`, 20, 86400);
  const v = parse(collaborationSchema, input);
  const t = await targetUser(recipientId);
  assertContactAllowed(actor, t);
  if (recipientId === actor.id) throw new AppError("You can't send a request to yourself");
  await prisma.collaborationRequest.create({ data: { senderId: actor.id, recipientId, type: v.type, message: v.message } });
  await notify(recipientId, "connection", `${v.type} request`, `${actor.name} sent you a ${v.type.toLowerCase()} request.`, "/dashboard/network");
}

export async function respondCollaboration(actorIn: Actor | null, id: string, accept: boolean) {
  const actor = requireActor(actorIn);
  const c = await prisma.collaborationRequest.findUniqueOrThrow({ where: { id } });
  if (c.recipientId !== actor.id) throw new ForbiddenError();
  await prisma.collaborationRequest.update({ where: { id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() } });
  if (accept) await notify(c.senderId, "connection", "Collaboration request accepted", `${actor.name} accepted your ${c.type.toLowerCase()} request.`, "/dashboard/network");
}

export async function networkOverview(actor: Actor) {
  const prof = { select: { profile: { select: { fullName: true, slug: true, headline: true } } } };
  const [incoming, outgoing, connections, collabIn, collabOut, followers, following, intros] = await Promise.all([
    prisma.connection.findMany({ where: { addresseeId: actor.id, status: "PENDING" }, include: { requester: prof }, orderBy: { createdAt: "desc" } }),
    prisma.connection.findMany({ where: { requesterId: actor.id, status: "PENDING" }, include: { addressee: prof }, orderBy: { createdAt: "desc" } }),
    prisma.connection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: actor.id }, { addresseeId: actor.id }] }, include: { requester: prof, addressee: prof } }),
    prisma.collaborationRequest.findMany({ where: { recipientId: actor.id }, include: { sender: prof }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.collaborationRequest.findMany({ where: { senderId: actor.id }, include: { recipient: prof }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.follow.count({ where: { targetId: actor.id } }),
    prisma.follow.findMany({ where: { followerId: actor.id }, include: { target: prof } }),
    prisma.investorIntroduction.findMany({ where: { founderId: actor.id }, include: { business: true, investor: { select: { firmName: true, investorType: true, user: prof } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    incoming,
    outgoing,
    connections: connections.map((c) => (c.requesterId === actor.id ? { id: c.id, user: c.addressee, userId: c.addresseeId } : { id: c.id, user: c.requester, userId: c.requesterId })),
    collabIn,
    collabOut,
    followers,
    following,
    intros,
  };
}

/** Co-founder search: members open to co-founding (adults only, visible profiles). */
export async function cofounderSearch(actor: Actor, f: { skill?: string; district?: string }) {
  return prisma.profile.findMany({
    where: {
      userId: { not: actor.id },
      isMinor: false,
      showInDirectory: true,
      visibility: { in: ["PUBLIC", "MEMBERS"] },
      user: { status: "ACTIVE", founder: { is: { openToCofounder: true } } },
      ...(f.skill ? { skills: { has: f.skill } } : {}),
      ...(f.district ? { districtId: f.district } : {}),
    },
    select: { userId: true, slug: true, fullName: true, headline: true, skills: true, district: { select: { name: true } } },
    take: 60,
  });
}

// ───────── Saved items & opportunity application tracking ─────────

export async function toggleSaved(actorIn: Actor | null, itemType: SavedItemType, itemId: string) {
  const actor = requireActor(actorIn);
  const key = { userId_itemType_itemId: { userId: actor.id, itemType, itemId } };
  const existing = await prisma.savedItem.findUnique({ where: key });
  if (existing) {
    await prisma.savedItem.delete({ where: key });
    return false;
  }
  await prisma.savedItem.create({ data: { userId: actor.id, itemType, itemId } });
  return true;
}

export async function savedItems(actor: Actor) {
  const items = await prisma.savedItem.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" } });
  const ids = (t: SavedItemType) => items.filter((i) => i.itemType === t).map((i) => i.itemId);
  const [opps, events, businesses, courses, stories] = await Promise.all([
    prisma.opportunity.findMany({ where: { id: { in: ids("OPPORTUNITY") } } }),
    prisma.event.findMany({ where: { id: { in: ids("EVENT") } } }),
    prisma.business.findMany({ where: { id: { in: ids("BUSINESS") } } }),
    prisma.course.findMany({ where: { id: { in: ids("COURSE") } } }),
    prisma.story.findMany({ where: { id: { in: ids("STORY") } } }),
  ]);
  return { opportunities: opps, events, businesses, courses, stories };
}

// ───────── Moderation reports (member side + admin) ─────────

export async function fileReport(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  await rateLimit(`report:${actor.id}`, 20, 86400);
  const v = parse(reportSchema, input);
  let label = v.targetId;
  let reportedUserId: string | null = null;
  if (v.targetType === "profile") {
    const p = await prisma.profile.findFirst({ where: { OR: [{ userId: v.targetId }, { slug: v.targetId }] } });
    if (!p) throw new NotFoundError("Profile");
    label = `Profile: ${p.fullName}`;
    reportedUserId = p.userId;
  } else if (v.targetType === "business") {
    const b = await prisma.business.findFirst({ where: { OR: [{ id: v.targetId }, { slug: v.targetId }] } });
    if (!b) throw new NotFoundError("Business");
    label = `Business: ${b.name}`;
    reportedUserId = b.ownerId;
  }
  const isSafeguarding = v.reason.startsWith("Safeguarding");
  const r = await prisma.moderationReport.create({
    data: { reporterId: actor.id, reportedUserId, targetType: v.targetType, targetId: v.targetId, targetLabel: label, reason: v.reason, details: v.details, isSafeguarding, status: isSafeguarding ? "ESCALATED" : "OPEN" },
  });
  if (isSafeguarding) {
    // Escalate immediately to everyone holding the safeguarding permission.
    const handlers = await prisma.user.findMany({ where: { status: "ACTIVE", roles: { some: { role: { permissions: { some: { permission: { key: "safeguarding.handle" } } } } } } }, select: { id: true } });
    for (const h of handlers) await notify(h.id, "safety", "Safeguarding concern reported", `A safeguarding report was filed about ${label}. Review within 24 hours.`, "/moderation");
    await audit({ actor, action: "safeguarding.escalated", summary: `Safeguarding report escalated: ${label}`, targetType: "report", targetId: r.id });
  }
  return r;
}

export async function adminReports(actor: Actor, status?: string) {
  assertCan(actor, "moderation.handle");
  const canSafeguard = actor.permissions.has("safeguarding.handle");
  return prisma.moderationReport.findMany({
    where: { ...(status ? { status: status as "OPEN" } : { status: { in: ["OPEN", "REVIEWING", "ESCALATED"] } }), ...(canSafeguard ? {} : { isSafeguarding: false }) },
    orderBy: [{ isSafeguarding: "desc" }, { createdAt: "asc" }],
    include: { reporter: { select: { profile: { select: { fullName: true } } } }, reportedUser: { select: { id: true, email: true, status: true, profile: { select: { fullName: true, slug: true } } } } },
  });
}

export async function resolveReport(actor: Actor, id: string, action: "DISMISSED" | "ACTIONED" | "REVIEWING", resolution: string, suspendUser = false) {
  const r = await prisma.moderationReport.findUniqueOrThrow({ where: { id } });
  assertCan(actor, r.isSafeguarding ? "safeguarding.handle" : "moderation.handle");
  await prisma.moderationReport.update({ where: { id }, data: { status: action, resolution: resolution.slice(0, 2000), handledById: actor.id } });
  if (suspendUser && r.reportedUserId) {
    assertCan(actor, "members.status");
    await prisma.user.update({ where: { id: r.reportedUserId }, data: { status: "SUSPENDED", suspendedReason: resolution.slice(0, 500) } });
    await prisma.session.deleteMany({ where: { userId: r.reportedUserId } });
  }
  await audit({ actor, action: "moderation.resolve", summary: `${action === "DISMISSED" ? "Dismissed" : action === "ACTIONED" ? "Actioned" : "Reviewing"} report: ${r.targetLabel}${suspendUser ? " (user suspended)" : ""}`, targetType: "report", targetId: id });
}
