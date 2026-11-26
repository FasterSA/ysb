import { prisma, type BusinessStage } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, type Actor } from "../rbac";
import { feedbackSchema, investorIntroSchema, mentorshipRequestSchema, parse, sessionScheduleSchema } from "../validation";

export async function getMentorBySlug(slug: string) {
  return prisma.mentor.findFirst({
    where: { approvalStatus: "APPROVED", user: { status: "ACTIVE", profile: { slug } } },
    include: {
      user: { select: { id: true, profile: { select: { fullName: true, slug: true, photoKey: true, headline: true, bio: true, languages: true, district: { select: { name: true } } } } } },
      requests: { where: { sessions: { some: { rating: { not: null } } } }, select: { sessions: { select: { rating: true, feedback: true } } }, take: 20 },
    },
  });
}

export async function requestMentorship(actorIn: Actor | null, mentorId: string, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(mentorshipRequestSchema, input);
  const m = await prisma.mentor.findUnique({ where: { id: mentorId }, include: { user: { select: { profile: { select: { isMinor: true } } } } } });
  if (!m || m.approvalStatus !== "APPROVED") throw new NotFoundError("Mentor");
  if (m.userId === actor.id) throw new AppError("You can't request yourself");
  if (m.availability === "closed") throw new AppError("This mentor is not accepting requests right now");
  const pending = await prisma.mentorshipRequest.findFirst({ where: { mentorId, menteeId: actor.id, status: { in: ["PENDING", "ACCEPTED"] } } });
  if (pending) throw new AppError("You already have an open request with this mentor");
  const r = await prisma.mentorshipRequest.create({ data: { mentorId, menteeId: actor.id, topic: v.topic, message: v.message } });
  await notify(m.userId, "mentorship", "New mentorship request", `${actor.name} asked for help with “${v.topic}”.`, "/dashboard/requests");
  return r;
}

export async function withdrawMentorship(actorIn: Actor | null, id: string) {
  const actor = requireActor(actorIn);
  const r = await prisma.mentorshipRequest.findUniqueOrThrow({ where: { id } });
  if (r.menteeId !== actor.id) throw new ForbiddenError();
  if (r.status !== "PENDING") throw new AppError("Only pending requests can be withdrawn");
  await prisma.mentorshipRequest.update({ where: { id }, data: { status: "WITHDRAWN" } });
}

async function asMentor(actor: Actor) {
  const m = await prisma.mentor.findUnique({ where: { userId: actor.id } });
  if (!m || m.approvalStatus !== "APPROVED") throw new ForbiddenError("Your mentor profile isn't approved yet");
  return m;
}

export async function respondMentorship(actorIn: Actor | null, id: string, accept: boolean, note?: string) {
  const actor = requireActor(actorIn);
  const m = await asMentor(actor);
  const r = await prisma.mentorshipRequest.findUniqueOrThrow({ where: { id } });
  if (r.mentorId !== m.id) throw new ForbiddenError();
  if (r.status !== "PENDING") throw new AppError("Already answered");
  await prisma.mentorshipRequest.update({ where: { id }, data: { status: accept ? "ACCEPTED" : "DECLINED", responseNote: note?.slice(0, 1000) } });
  await notify(r.menteeId, "mentorship", accept ? "Mentorship request accepted" : "Mentorship request declined", accept ? `${actor.name} accepted your request. They'll propose a session time.` : `${actor.name} can't take this on right now.${note ? " " + note : ""}`, "/dashboard/mentorship");
}

export async function scheduleSession(actorIn: Actor | null, requestId: string, input: unknown) {
  const actor = requireActor(actorIn);
  const m = await asMentor(actor);
  const r = await prisma.mentorshipRequest.findUniqueOrThrow({ where: { id: requestId }, include: { mentee: { select: { profile: { select: { isMinor: true } } } } } });
  if (r.mentorId !== m.id) throw new ForbiddenError();
  if (r.status !== "ACCEPTED") throw new AppError("Accept the request first");
  const v = parse(sessionScheduleSchema, input);
  if (r.mentee.profile?.isMinor && v.channel === "Phone") throw new AppError("Sessions with members under 18 must use an approved video channel or public venue", 422, "validation_error", { channel: "Not allowed for members under 18" });
  const s = await prisma.mentorshipSession.create({ data: { requestId, scheduledAt: v.scheduledAt, durationMin: v.durationMin, channel: v.channel } });
  await notify(r.menteeId, "mentorship", "Mentorship session scheduled", `${actor.name} scheduled a ${v.durationMin}-minute session on ${v.scheduledAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} via ${v.channel}.`, "/dashboard/mentorship");
  return s;
}

export async function completeSession(actorIn: Actor | null, sessionId: string, notes?: string) {
  const actor = requireActor(actorIn);
  const m = await asMentor(actor);
  const s = await prisma.mentorshipSession.findUniqueOrThrow({ where: { id: sessionId }, include: { request: true } });
  if (s.request.mentorId !== m.id) throw new ForbiddenError();
  await prisma.mentorshipSession.update({ where: { id: sessionId }, data: { status: "COMPLETED", completedAt: new Date(), mentorNotes: notes?.slice(0, 2000) } });
  await notify(s.request.menteeId, "mentorship", "Session completed", "How did it go? Leave feedback for your mentor.", "/dashboard/mentorship");
}

export async function cancelSession(actorIn: Actor | null, sessionId: string) {
  const actor = requireActor(actorIn);
  const s = await prisma.mentorshipSession.findUniqueOrThrow({ where: { id: sessionId }, include: { request: { include: { mentor: true } } } });
  if (s.request.mentor.userId !== actor.id && s.request.menteeId !== actor.id) throw new ForbiddenError();
  await prisma.mentorshipSession.update({ where: { id: sessionId }, data: { status: "CANCELLED" } });
  const other = s.request.mentor.userId === actor.id ? s.request.menteeId : s.request.mentor.userId;
  await notify(other, "mentorship", "Session cancelled", `${actor.name} cancelled the session on ${s.scheduledAt.toLocaleDateString("en-GB")}.`, "/dashboard/mentorship");
}

export async function giveFeedback(actorIn: Actor | null, sessionId: string, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(feedbackSchema, input);
  const s = await prisma.mentorshipSession.findUniqueOrThrow({ where: { id: sessionId }, include: { request: true } });
  if (s.request.menteeId !== actor.id) throw new ForbiddenError();
  if (s.status !== "COMPLETED") throw new AppError("Feedback opens after the session is completed");
  if (s.rating) throw new AppError("Feedback already given");
  await prisma.mentorshipSession.update({ where: { id: sessionId }, data: { rating: v.rating, feedback: v.feedback } });
}

export async function menteeOverview(actor: Actor) {
  return prisma.mentorshipRequest.findMany({
    where: { menteeId: actor.id },
    orderBy: { createdAt: "desc" },
    include: { sessions: { orderBy: { scheduledAt: "asc" } }, mentor: { include: { user: { select: { profile: { select: { fullName: true, slug: true } } } } } } },
  });
}

export async function mentorOverview(actor: Actor) {
  const m = await prisma.mentor.findUnique({ where: { userId: actor.id } });
  if (!m) return null;
  const requests = await prisma.mentorshipRequest.findMany({
    where: { mentorId: m.id },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { sessions: { orderBy: { scheduledAt: "asc" } }, mentee: { select: { profile: { select: { fullName: true, slug: true, headline: true, isMinor: true } } } } },
  });
  return { mentor: m, requests };
}

export async function applyAsMentor(actorIn: Actor | null, input: { title: string; organisation?: string; expertise: string; sectors?: string; stages?: string[]; yearsExperience?: number | string; monthlyCapacity?: number | string }) {
  const actor = requireActor(actorIn);
  if (actor.isMinor) throw new ForbiddenError("Mentors must be 18 or older");
  if (!input.title || input.title.length < 2) throw new AppError("Add your current title", 422, "validation_error", { title: "Required" });
  const list = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 15);
  const data = {
    title: input.title.slice(0, 120),
    organisation: input.organisation?.slice(0, 120) || null,
    expertise: list(input.expertise),
    sectors: list(input.sectors),
    preferredStages: (input.stages ?? []).filter((s) => ["IDEA", "VALIDATION", "EARLY", "GROWTH", "ESTABLISHED"].includes(s)) as BusinessStage[],
    yearsExperience: Math.max(0, Math.min(60, Number(input.yearsExperience) || 0)),
    monthlyCapacity: Math.max(0, Math.min(20, Number(input.monthlyCapacity) || 2)),
  };
  const existing = await prisma.mentor.findUnique({ where: { userId: actor.id } });
  if (existing) return prisma.mentor.update({ where: { id: existing.id }, data });
  return prisma.mentor.create({ data: { ...data, userId: actor.id, approvalStatus: "PENDING" } });
}

export async function setMentorAvailability(actorIn: Actor | null, availability: "open" | "limited" | "closed") {
  const actor = requireActor(actorIn);
  await prisma.mentor.update({ where: { userId: actor.id }, data: { availability } });
}

// ───────── Admin ─────────

export async function adminMentors(actor: Actor) {
  assertCan(actor, "mentors.manage");
  const [mentors, investors, requests, sessions] = await Promise.all([
    prisma.mentor.findMany({ orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }], include: { user: { select: { email: true, profile: { select: { fullName: true, slug: true } } } }, _count: { select: { requests: true } } } }),
    prisma.investor.findMany({ orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }], include: { user: { select: { email: true, profile: { select: { fullName: true } } } }, _count: { select: { introductions: true } } } }),
    prisma.mentorshipRequest.groupBy({ by: ["status"], _count: true }),
    prisma.mentorshipSession.findMany({ orderBy: { scheduledAt: "desc" }, take: 50, include: { request: { include: { mentor: { include: { user: { select: { profile: { select: { fullName: true } } } } } }, mentee: { select: { profile: { select: { fullName: true } } } } } } } }),
  ]);
  return { mentors, investors, requests, sessions };
}

export async function decideMentor(actor: Actor, mentorId: string, decision: "APPROVED" | "REJECTED", featured?: boolean) {
  assertCan(actor, "mentors.manage");
  const m = await prisma.mentor.update({ where: { id: mentorId }, data: { approvalStatus: decision, ...(featured !== undefined ? { featured } : {}) } });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "mentor" } });
  if (decision === "APPROVED" && !(await prisma.userRole.findFirst({ where: { userId: m.userId, roleId: role.id } }))) await prisma.userRole.create({ data: { userId: m.userId, roleId: role.id, grantedById: actor.id } });
  await audit({ actor, action: "mentors.decide", summary: `${decision === "APPROVED" ? "Approved" : "Rejected"} mentor application`, targetType: "mentor", targetId: mentorId });
  await notify(m.userId, "application_status", decision === "APPROVED" ? "You're an approved YSB mentor" : "Mentor application not approved", decision === "APPROVED" ? "Founders can now find you in the mentor directory." : "Thank you for applying. Contact us for details.", "/dashboard");
}

export async function setMentorFeatured(actor: Actor, mentorId: string, featured: boolean) {
  assertCan(actor, "mentors.manage");
  await prisma.mentor.update({ where: { id: mentorId }, data: { featured } });
}

// ───────── Investors ─────────

export async function applyAsInvestor(actorIn: Actor | null, input: { firmName?: string; investorType: string; sectors?: string; stages?: string[]; thesis?: string; ticketMinBdt?: string | number; ticketMaxBdt?: string | number }) {
  const actor = requireActor(actorIn);
  if (actor.isMinor) throw new ForbiddenError("Investors must be 18 or older");
  const list = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 15);
  const data = {
    firmName: input.firmName?.slice(0, 160) || null,
    investorType: ["Angel", "Venture capital", "Impact fund", "Corporate", "Accelerator"].includes(input.investorType) ? input.investorType : "Angel",
    sectors: list(input.sectors),
    stages: (input.stages ?? []).filter((s) => ["IDEA", "VALIDATION", "EARLY", "GROWTH", "ESTABLISHED"].includes(s)) as BusinessStage[],
    thesis: input.thesis?.slice(0, 2000) || null,
    ticketMinBdt: Number(input.ticketMinBdt) || null,
    ticketMaxBdt: Number(input.ticketMaxBdt) || null,
  };
  return prisma.investor.upsert({ where: { userId: actor.id }, create: { ...data, userId: actor.id }, update: data });
}

export async function decideInvestor(actor: Actor, investorId: string, decision: "APPROVED" | "REJECTED") {
  assertCan(actor, "mentors.manage");
  const inv = await prisma.investor.update({ where: { id: investorId }, data: { approvalStatus: decision } });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "investor" } });
  if (decision === "APPROVED" && !(await prisma.userRole.findFirst({ where: { userId: inv.userId, roleId: role.id } }))) await prisma.userRole.create({ data: { userId: inv.userId, roleId: role.id, grantedById: actor.id } });
  await audit({ actor, action: "investors.decide", summary: `${decision === "APPROVED" ? "Approved" : "Rejected"} investor`, targetType: "investor", targetId: investorId });
  await notify(inv.userId, "application_status", decision === "APPROVED" ? "Investor profile approved" : "Investor application not approved", decision === "APPROVED" ? "You can now discover verified ventures that opted in." : "Contact us for details.", "/dashboard");
}

/** Verified ventures that opted into investor discovery. */
export async function investorDiscovery(actor: Actor, f: { category?: string; stage?: string }) {
  const inv = await prisma.investor.findUnique({ where: { userId: actor.id } });
  if (!inv || inv.approvalStatus !== "APPROVED") throw new ForbiddenError("Investor approval required");
  return prisma.business.findMany({
    where: { verificationStatus: "VERIFIED", investorVisible: true, deletedAt: null, suspendedAt: null, ...(f.category ? { category: { slug: f.category } } : {}), ...(f.stage ? { stage: f.stage as BusinessStage } : {}) },
    include: { category: true, district: true, introductions: { where: { investorId: inv.id }, select: { status: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
}

export async function requestIntroduction(actor: Actor, input: unknown) {
  const v = parse(investorIntroSchema, input);
  const inv = await prisma.investor.findUnique({ where: { userId: actor.id } });
  if (!inv || inv.approvalStatus !== "APPROVED") throw new ForbiddenError("Investor approval required");
  const b = await prisma.business.findFirst({ where: { id: v.businessId, verificationStatus: "VERIFIED", investorVisible: true, deletedAt: null } });
  if (!b) throw new NotFoundError("Venture");
  if (await prisma.investorIntroduction.findUnique({ where: { investorId_businessId: { investorId: inv.id, businessId: b.id } } })) throw new AppError("You've already requested an introduction");
  const intro = await prisma.investorIntroduction.create({ data: { investorId: inv.id, businessId: b.id, founderId: b.ownerId, message: v.message } });
  await notify(b.ownerId, "connection", "Investor introduction request", `An approved investor would like an introduction to ${b.name}. You decide whether to accept.`, "/dashboard/network");
  return intro;
}

/** Founder-controlled acceptance. Contact details are shared only after acceptance. */
export async function respondIntroduction(actorIn: Actor | null, id: string, accept: boolean) {
  const actor = requireActor(actorIn);
  const intro = await prisma.investorIntroduction.findUniqueOrThrow({ where: { id }, include: { investor: true, business: true } });
  if (intro.founderId !== actor.id) throw new ForbiddenError();
  await prisma.investorIntroduction.update({ where: { id }, data: { status: accept ? "ACCEPTED" : "DECLINED" } });
  await notify(intro.investor.userId, "connection", accept ? "Introduction accepted" : "Introduction declined", accept ? `${intro.business.name} accepted your introduction. You can now see the founder's contact email in your dashboard.` : `${intro.business.name} declined the introduction.`, "/dashboard");
}

export async function investorOverview(actor: Actor) {
  const inv = await prisma.investor.findUnique({
    where: { userId: actor.id },
    include: { introductions: { orderBy: { createdAt: "desc" }, include: { business: true, founder: { select: { email: true, profile: { select: { fullName: true } } } } } } },
  });
  if (!inv) return null;
  // Only reveal founder email after the founder accepted.
  return { ...inv, introductions: inv.introductions.map((i) => ({ ...i, founder: { name: i.founder.profile?.fullName, email: i.status === "ACCEPTED" ? i.founder.email : null } })) };
}
