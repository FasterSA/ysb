import { prisma, type ContentStatus, type EventType } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, type Actor } from "../rbac";
import { certificateCode, paginate, slugify, ticketCode, toPage, uniqueSlug } from "../util";
import { eventSchema, parse } from "../validation";

export async function listEvents(f: { when?: string; type?: string; division?: string; mode?: string; q?: string; page?: string | number }) {
  const { skip, take, page, pageSize } = paginate(f.page, 18);
  const now = new Date();
  const where = {
    status: "PUBLISHED" as ContentStatus,
    deletedAt: null,
    ...(f.when === "past" ? { startsAt: { lt: now } } : { OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }] }),
    ...(f.type ? { type: f.type as EventType } : {}),
    ...(f.mode ? { mode: f.mode as "IN_PERSON" | "ONLINE" | "HYBRID" } : {}),
    ...(f.division ? { district: { divisionId: f.division } } : {}),
    ...(f.q ? { title: { contains: f.q.slice(0, 80), mode: "insensitive" as const } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.event.findMany({ where, skip, take, orderBy: { startsAt: f.when === "past" ? "desc" : "asc" }, include: { district: true, _count: { select: { registrations: { where: { status: "CONFIRMED" } } } } } }),
    prisma.event.count({ where }),
  ]);
  return toPage(items, total, page, pageSize);
}

export async function getEvent(slug: string, viewer: Actor | null) {
  const e = await prisma.event.findFirst({ where: { slug, deletedAt: null }, include: { district: { include: { division: true } } } });
  if (!e || (e.status !== "PUBLISHED" && !viewer?.permissions.has("events.manage"))) return null;
  const [confirmed, waitlisted, mine] = await Promise.all([
    prisma.eventRegistration.count({ where: { eventId: e.id, status: "CONFIRMED" } }),
    prisma.eventRegistration.count({ where: { eventId: e.id, status: "WAITLISTED" } }),
    viewer ? prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId: e.id, userId: viewer.id } }, include: { attendance: true } }) : null,
  ]);
  return { event: e, confirmed, waitlisted, seatsLeft: Math.max(0, e.capacity - confirmed), mine };
}

/** Register for an event, with capacity, waitlist, deadline and minor-safeguarding rules. */
export async function registerForEvent(actorIn: Actor | null, eventId: string, teamName?: string) {
  const actor = requireActor(actorIn);
  return prisma.$transaction(
    async (tx) => {
      // Lock the event row so concurrent registrations can't overbook.
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
      const e = await tx.event.findFirst({ where: { id: eventId, status: "PUBLISHED", deletedAt: null } });
      if (!e) throw new NotFoundError("Event");
      const now = new Date();
      if ((e.endsAt ?? e.startsAt) < now) throw new AppError("This event has ended.");
      if (e.registrationDeadline && e.registrationDeadline < now) throw new AppError("Registration closed on the deadline.");
      if (e.externalUrl) throw new AppError("Registration for this event happens on the organiser's site.");
      if (e.mode !== "ONLINE" && e.requiresGuardianConsentForMinors && actor.isMinor) {
        const p = await tx.profile.findUnique({ where: { userId: actor.id } });
        if (!p?.guardianConsentAt) throw new ForbiddenError("Members under 18 need guardian consent before registering for in-person events. We emailed your guardian a consent link when you joined.");
      }
      const existing = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: actor.id } } });
      if (existing && existing.status !== "CANCELLED") throw new AppError("You're already registered");
      const confirmed = await tx.eventRegistration.count({ where: { eventId, status: "CONFIRMED" } });
      const full = confirmed >= e.capacity;
      if (full && !e.waitlistEnabled) throw new AppError("This event is full.");
      const waitPos = full ? (await tx.eventRegistration.count({ where: { eventId, status: "WAITLISTED" } })) + 1 : null;
      const data = { status: full ? ("WAITLISTED" as const) : ("CONFIRMED" as const), teamName: teamName?.slice(0, 120) || null, waitlistPosition: waitPos };
      const reg = existing
        ? await tx.eventRegistration.update({ where: { id: existing.id }, data })
        : await tx.eventRegistration.create({ data: { ...data, eventId, userId: actor.id, ticketCode: ticketCode() } });
      return { registration: reg, event: e };
    },
    { isolationLevel: "ReadCommitted" },
  ).then(async ({ registration, event }) => {
    await notify(
      actor.id,
      "event_reminder",
      registration.status === "CONFIRMED" ? "Registration confirmed" : "You're on the waitlist",
      registration.status === "CONFIRMED" ? `You're registered for ${event.title}. Your QR ticket is in your dashboard.` : `${event.title} is full. You're #${registration.waitlistPosition} on the waitlist and will be notified if a seat opens.`,
      "/dashboard/events",
    );
    return registration;
  });
}

/** Cancel and auto-promote the first waitlisted member. */
export async function cancelRegistration(actorIn: Actor | null, eventId: string) {
  const actor = requireActor(actorIn);
  const reg = await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: actor.id } } });
  if (!reg || reg.status === "CANCELLED") throw new NotFoundError("Registration");
  await prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: "CANCELLED", waitlistPosition: null } });
  if (reg.status === "CONFIRMED") await promoteWaitlist(eventId);
}

async function promoteWaitlist(eventId: string) {
  const e = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const confirmed = await prisma.eventRegistration.count({ where: { eventId, status: "CONFIRMED" } });
  if (confirmed >= e.capacity) return;
  const next = await prisma.eventRegistration.findFirst({ where: { eventId, status: "WAITLISTED" }, orderBy: [{ waitlistPosition: "asc" }, { createdAt: "asc" }] });
  if (!next) return;
  await prisma.eventRegistration.update({ where: { id: next.id }, data: { status: "CONFIRMED", waitlistPosition: null } });
  await notify(next.userId, "event_reminder", "A seat opened up", `You've moved from the waitlist to confirmed for ${e.title}.`, "/dashboard/events");
}

export async function myRegistrations(actor: Actor) {
  return prisma.eventRegistration.findMany({
    where: { userId: actor.id, status: { not: "CANCELLED" } },
    include: { event: true, attendance: true },
    orderBy: { event: { startsAt: "asc" } },
  });
}

// ───────── Admin ─────────

export async function adminListEvents(actor: Actor) {
  assertCan(actor, "events.manage");
  return prisma.event.findMany({
    where: { deletedAt: null },
    orderBy: { startsAt: "desc" },
    include: { district: true, _count: { select: { registrations: { where: { status: "CONFIRMED" } } } } },
  });
}

export async function saveEvent(actor: Actor, id: string | null, input: unknown) {
  assertCan(actor, "events.manage");
  const v = parse(eventSchema, input);
  if (v.endsAt && v.endsAt < v.startsAt) throw new AppError("End must be after start", 422, "validation_error", { endsAt: "End must be after start" });
  const data = {
    title: v.title,
    summary: v.summary,
    description: v.description,
    type: v.type,
    mode: v.mode,
    startsAt: v.startsAt,
    endsAt: v.endsAt ?? null,
    registrationDeadline: v.registrationDeadline ?? null,
    venue: v.venue,
    districtId: v.districtId ?? null,
    organizer: v.organizer ?? "Youth Startup Bangladesh",
    capacity: v.capacity,
    waitlistEnabled: v.waitlistEnabled,
    externalUrl: v.externalUrl ?? null,
    certificateEnabled: v.certificateEnabled,
    featured: v.featured,
  };
  if (id) {
    const before = await prisma.event.findUniqueOrThrow({ where: { id } });
    const e = await prisma.event.update({ where: { id }, data });
    if (v.capacity > before.capacity) for (let i = 0; i < v.capacity - before.capacity; i++) await promoteWaitlist(id);
    await audit({ actor, action: "events.update", summary: `Updated event “${e.title}”`, targetType: "event", targetId: id });
    return e;
  }
  const e = await prisma.event.create({ data: { ...data, slug: await uniqueSlug(slugify(v.title), (s) => prisma.event.findUnique({ where: { slug: s } }).then(Boolean)), status: "DRAFT" } });
  await audit({ actor, action: "events.create", summary: `Created event “${e.title}” (draft)`, targetType: "event", targetId: e.id });
  return e;
}

export async function setEventStatus(actor: Actor, id: string, status: ContentStatus) {
  assertCan(actor, "events.manage");
  const e = await prisma.event.update({ where: { id }, data: { status } });
  await audit({ actor, action: status === "PUBLISHED" ? "events.publish" : "events.unpublish", summary: `${status === "PUBLISHED" ? "Published" : "Unpublished"} event “${e.title}”`, targetType: "event", targetId: id });
}

export async function deleteEvent(actor: Actor, id: string) {
  assertCan(actor, "events.manage");
  const e = await prisma.event.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
  await audit({ actor, action: "events.delete", summary: `Deleted event “${e.title}”`, targetType: "event", targetId: id });
}

export async function eventRegistrations(actor: Actor, eventId: string) {
  assertCan(actor, "events.manage");
  return prisma.eventRegistration.findMany({
    where: { eventId },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: { attendance: true, user: { select: { email: true, profile: { select: { fullName: true, isMinor: true, guardianConsentAt: true, district: { select: { name: true } } } } } } },
  });
}

/** Check-in by ticket code (QR) or registration id. */
export async function markAttendance(actor: Actor, eventId: string, ticketOrId: string) {
  assertCan(actor, "events.manage");
  const reg = await prisma.eventRegistration.findFirst({ where: { eventId, OR: [{ id: ticketOrId }, { ticketCode: ticketOrId.trim().toUpperCase() }] }, include: { event: true } });
  if (!reg) throw new NotFoundError("Ticket");
  if (reg.status !== "CONFIRMED") throw new AppError("This ticket is not confirmed");
  await prisma.attendance.upsert({ where: { registrationId: reg.id }, create: { registrationId: reg.id, checkedInById: actor.id }, update: {} });
  if (reg.event.certificateEnabled && !(await prisma.certificate.findFirst({ where: { userId: reg.userId, eventId } }))) {
    await prisma.certificate.create({ data: { code: certificateCode(), userId: reg.userId, eventId, title: `Certificate of participation — ${reg.event.title}` } });
    await notify(reg.userId, "event_reminder", "Certificate issued", `Your participation certificate for ${reg.event.title} is in your dashboard.`, "/dashboard/certificates");
  }
  await audit({ actor, action: "events.attendance", summary: `Checked in ticket ${reg.ticketCode}`, targetType: "event", targetId: eventId });
  return reg;
}

export async function sendEventReminders(actor: Actor, eventId: string) {
  assertCan(actor, "events.manage");
  const e = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const regs = await prisma.eventRegistration.findMany({ where: { eventId, status: "CONFIRMED" } });
  for (const r of regs) await notify(r.userId, "event_reminder", `Reminder: ${e.title}`, `${e.title} starts ${e.startsAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} at ${e.venue}.`, `/events/${e.slug}`);
  await audit({ actor, action: "events.reminders", summary: `Sent reminders for “${e.title}” (${regs.length})`, targetType: "event", targetId: eventId });
  return regs.length;
}

export const myCertificates = (actor: Actor) => prisma.certificate.findMany({ where: { userId: actor.id, revokedAt: null }, orderBy: { issuedAt: "desc" } });
export const verifyCertificate = (code: string) =>
  prisma.certificate.findUnique({ where: { code: code.trim().toUpperCase() }, include: { user: { select: { profile: { select: { fullName: true } } } } } });
