import { prisma, Prisma, type NominationStatus } from "@ysb/db";
import { audit } from "../audit";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, type Actor } from "../rbac";
import { certificateCode, slugify } from "../util";
import { awardCategorySchema, awardProgrammeSchema, nominationSchema, parse, scoreSchema } from "../validation";

export type Criterion = { key: string; label: string; weight: number };
export const DEFAULT_CRITERIA: Criterion[] = [
  { key: "innovation", label: "Innovation", weight: 20 },
  { key: "market", label: "Market potential", weight: 20 },
  { key: "impact", label: "Impact", weight: 20 },
  { key: "model", label: "Business model", weight: 15 },
  { key: "execution", label: "Execution", weight: 15 },
  { key: "sustainability", label: "Sustainability", weight: 10 },
];

export async function currentProgramme() {
  return prisma.awardProgramme.findFirst({
    where: { status: "PUBLISHED" },
    orderBy: { year: "desc" },
    include: { categories: { orderBy: { sortOrder: "asc" } } },
  });
}

export function nominationsOpen(p: { nominationsOpenAt: Date; nominationsCloseAt: Date }) {
  const now = new Date();
  return p.nominationsOpenAt <= now && now <= p.nominationsCloseAt;
}

export async function publishedResults(programmeId: string) {
  const p = await prisma.awardProgramme.findUnique({ where: { id: programmeId } });
  if (!p?.resultsPublishedAt) return null;
  return prisma.nomination.findMany({
    where: { category: { programmeId }, status: { in: ["WINNER", "FINALIST"] } },
    orderBy: [{ category: { sortOrder: "asc" } }, { status: "desc" }, { rank: "asc" }],
    include: { category: true, business: { select: { name: true, slug: true, tagline: true, district: { select: { name: true } } } } },
  });
}

export async function submitNomination(actorIn: Actor | null, input: unknown) {
  const actor = requireActor(actorIn);
  const v = parse(nominationSchema, input);
  const cat = await prisma.awardCategory.findUnique({ where: { id: v.categoryId }, include: { programme: true } });
  if (!cat || cat.programme.status !== "PUBLISHED") throw new NotFoundError("Category");
  if (!nominationsOpen(cat.programme)) throw new AppError("Nominations are closed");
  const b = await prisma.business.findFirst({ where: { id: v.businessId, ownerId: actor.id, deletedAt: null } });
  if (!b) throw new ForbiddenError("You can only nominate a business you own");
  if (await prisma.nomination.findUnique({ where: { categoryId_businessId: { categoryId: cat.id, businessId: b.id } } })) throw new AppError("This business is already nominated in this category", 422, "validation_error", { categoryId: "Already nominated in this category" });
  const n = await prisma.nomination.create({ data: { categoryId: cat.id, businessId: b.id, nominatorId: actor.id, statement: v.statement, traction: v.traction, impact: v.impact, declarationAccurate: true, declarationConsent: true } });
  await notify(actor.id, "award", "Nomination submitted", `${b.name} was nominated for ${cat.name}. Track its status in your dashboard.`, "/dashboard/awards");
  return n;
}

export async function withdrawNomination(actorIn: Actor | null, id: string) {
  const actor = requireActor(actorIn);
  const n = await prisma.nomination.findUniqueOrThrow({ where: { id } });
  if (n.nominatorId !== actor.id) throw new ForbiddenError();
  if (!["SUBMITTED", "ELIGIBILITY_CHECK", "ELIGIBLE"].includes(n.status)) throw new AppError("This nomination is already with the jury");
  await prisma.nomination.update({ where: { id }, data: { status: "WITHDRAWN" } });
}

export const myNominations = (actor: Actor) =>
  prisma.nomination.findMany({ where: { nominatorId: actor.id }, orderBy: { createdAt: "desc" }, include: { category: { include: { programme: true } }, business: { select: { name: true } } } });

// ───────── Admin ─────────

export async function adminAwards(actor: Actor) {
  assertCan(actor, "awards.manage");
  return prisma.awardProgramme.findMany({
    orderBy: { year: "desc" },
    include: { categories: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { nominations: true } } } } },
  });
}

export async function saveProgramme(actor: Actor, id: string | null, input: unknown) {
  assertCan(actor, "awards.manage");
  const v = parse(awardProgrammeSchema, input);
  if (v.nominationsCloseAt <= v.nominationsOpenAt) throw new AppError("Close date must be after open date", 422, "validation_error", { nominationsCloseAt: "Must be after open date" });
  const p = id ? await prisma.awardProgramme.update({ where: { id }, data: v }) : await prisma.awardProgramme.create({ data: { ...v, slug: `${slugify(v.title)}-${v.year}`, status: "DRAFT" } });
  await audit({ actor, action: "awards.programme_save", summary: `Saved award programme “${p.title}”`, targetType: "award_programme", targetId: p.id });
  return p;
}

export async function setProgrammeStatus(actor: Actor, id: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
  assertCan(actor, "awards.manage");
  const p = await prisma.awardProgramme.update({ where: { id }, data: { status } });
  await audit({ actor, action: "awards.programme_status", summary: `Set “${p.title}” to ${status}`, targetType: "award_programme", targetId: id });
}

export async function saveCategory(actor: Actor, programmeId: string, id: string | null, input: unknown) {
  assertCan(actor, "awards.manage");
  const v = parse(awardCategorySchema, input);
  const data = { name: v.name, description: v.description, maxAgeYears: v.maxAgeYears ?? 35 };
  if (id) await prisma.awardCategory.update({ where: { id }, data });
  else await prisma.awardCategory.create({ data: { ...data, programmeId, slug: slugify(v.name), criteria: DEFAULT_CRITERIA as unknown as Prisma.InputJsonValue, sortOrder: await prisma.awardCategory.count({ where: { programmeId } }) } });
  await audit({ actor, action: "awards.category_save", summary: `Saved award category “${v.name}”`, targetType: "award_programme", targetId: programmeId });
}

export async function deleteCategory(actor: Actor, id: string) {
  assertCan(actor, "awards.manage");
  if (await prisma.nomination.count({ where: { categoryId: id } })) throw new AppError("Categories with nominations can't be deleted");
  const c = await prisma.awardCategory.delete({ where: { id } });
  await audit({ actor, action: "awards.category_delete", summary: `Deleted award category “${c.name}”`, targetType: "award_programme", targetId: c.programmeId });
}

export async function adminNominations(actor: Actor, f: { programmeId?: string; categoryId?: string; status?: string }) {
  assertCan(actor, "awards.manage");
  return prisma.nomination.findMany({
    where: {
      ...(f.categoryId ? { categoryId: f.categoryId } : f.programmeId ? { category: { programmeId: f.programmeId } } : {}),
      ...(f.status ? { status: f.status as NominationStatus } : {}),
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
    include: {
      category: true,
      business: { select: { id: true, name: true, slug: true, verificationStatus: true, foundedYear: true, stage: true } },
      nominator: { select: { email: true, profile: { select: { fullName: true, dateOfBirth: true } } } },
      assignments: { include: { juryMember: { include: { user: { select: { profile: { select: { fullName: true } } } } } }, score: true } },
    },
  });
}

const ALLOWED_STATUS_FLOW: Record<string, NominationStatus[]> = {
  SUBMITTED: ["ELIGIBILITY_CHECK", "ELIGIBLE", "INELIGIBLE"],
  ELIGIBILITY_CHECK: ["ELIGIBLE", "INELIGIBLE"],
  ELIGIBLE: ["UNDER_JURY_REVIEW", "INELIGIBLE"],
  UNDER_JURY_REVIEW: ["SHORTLISTED", "NOT_SELECTED"],
  SHORTLISTED: ["FINALIST", "NOT_SELECTED"],
  FINALIST: ["WINNER", "NOT_SELECTED"],
};

export async function setNominationStatus(actor: Actor, id: string, status: NominationStatus, note?: string) {
  assertCan(actor, "awards.manage");
  const n = await prisma.nomination.findUniqueOrThrow({ where: { id }, include: { business: true, category: true } });
  if (!ALLOWED_STATUS_FLOW[n.status]?.includes(status)) throw new AppError(`Can't move from ${n.status} to ${status}`);
  if (status === "FINALIST" && n.business.verificationStatus !== "VERIFIED") throw new AppError("Finalists must pass business verification first");
  await prisma.nomination.update({ where: { id }, data: { status, eligibilityNote: note ?? n.eligibilityNote } });
  await audit({ actor, action: "awards.nomination_status", summary: `${n.business.name} (${n.category.name}): ${n.status} → ${status}`, targetType: "nomination", targetId: id, meta: { note: note ?? null } });
  const visible: NominationStatus[] = ["ELIGIBLE", "INELIGIBLE", "SHORTLISTED"];
  if (visible.includes(status)) await notify(n.nominatorId, "award", "Nomination update", `${n.business.name} — ${n.category.name}: ${status.replace(/_/g, " ").toLowerCase()}.${note && status === "INELIGIBLE" ? " " + note : ""}`, "/dashboard/awards");
}

// ───────── Jury ─────────

export async function listJury(actor: Actor) {
  assertCan(actor, "awards.manage");
  return prisma.juryMember.findMany({
    include: { user: { select: { email: true, profile: { select: { fullName: true } } } }, assignments: { include: { score: true } } },
  });
}

export async function addJuryMember(actor: Actor, email: string, expertise?: string) {
  assertCan(actor, "awards.manage");
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) throw new AppError("No member with that email. Ask them to register first.", 422, "validation_error", { email: "Not found" });
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "jury_member" } });
  await prisma.juryMember.upsert({ where: { userId: user.id }, create: { userId: user.id, expertise }, update: { active: true, expertise } });
  if (!(await prisma.userRole.findFirst({ where: { userId: user.id, roleId: role.id } }))) await prisma.userRole.create({ data: { userId: user.id, roleId: role.id, grantedById: actor.id } });
  await audit({ actor, action: "awards.jury_add", summary: `Added jury member ${email}`, targetType: "user", targetId: user.id });
}

export async function assignJury(actor: Actor, nominationId: string, juryMemberId: string) {
  assertCan(actor, "awards.manage");
  const n = await prisma.nomination.findUniqueOrThrow({ where: { id: nominationId }, include: { business: true } });
  if (!["ELIGIBLE", "UNDER_JURY_REVIEW"].includes(n.status)) throw new AppError("Only eligible nominations can be assigned to the jury");
  const j = await prisma.juryMember.findUniqueOrThrow({ where: { id: juryMemberId } });
  if (j.userId === n.nominatorId || j.userId === n.business.ownerId) throw new AppError("A jury member can't score their own nomination");
  await prisma.juryAssignment.create({ data: { juryMemberId, nominationId } });
  if (n.status === "ELIGIBLE") await prisma.nomination.update({ where: { id: nominationId }, data: { status: "UNDER_JURY_REVIEW" } });
  await audit({ actor, action: "awards.jury_assign", summary: `Assigned jury to ${n.business.name}`, targetType: "nomination", targetId: nominationId });
  await notify(j.userId, "award", "New nomination to review", `You've been assigned ${n.business.name}. Declare any conflict of interest before scoring.`, "/dashboard");
}

async function myAssignment(actor: Actor, assignmentId: string) {
  if (!actor.permissions.has("jury.score")) throw new ForbiddenError();
  const a = await prisma.juryAssignment.findUnique({ where: { id: assignmentId }, include: { juryMember: true, score: true, nomination: { include: { category: true, business: true } } } });
  if (!a || a.juryMember.userId !== actor.id) throw new ForbiddenError("This nomination is not assigned to you");
  return a;
}

/** Jury members see only their own assignments. */
export async function juryAssignments(actor: Actor) {
  if (!actor.permissions.has("jury.score")) throw new ForbiddenError();
  return prisma.juryAssignment.findMany({
    where: { juryMember: { userId: actor.id } },
    orderBy: { createdAt: "asc" },
    include: {
      score: true,
      nomination: {
        select: {
          id: true,
          statement: true,
          traction: true,
          impact: true,
          category: true,
          business: { select: { name: true, slug: true, tagline: true, description: true, stage: true, foundedYear: true, district: { select: { name: true } } } },
        },
      },
    },
  });
}

export async function declareConflict(actor: Actor, assignmentId: string, hasConflict: boolean, note?: string) {
  const a = await myAssignment(actor, assignmentId);
  if (a.score?.lockedAt) throw new AppError("Score already submitted");
  await prisma.juryAssignment.update({ where: { id: assignmentId }, data: { coiDeclared: true, coiDeclaredAt: new Date(), hasConflict, conflictNote: note?.slice(0, 1000) } });
  await audit({ actor, action: "awards.coi_declared", summary: `${hasConflict ? "Declared a conflict" : "Declared no conflict"} for ${a.nomination.business.name}`, targetType: "jury_assignment", targetId: assignmentId });
}

/** Save draft or submit (submit locks the score permanently — enforced by a DB trigger too). */
export async function saveScore(actor: Actor, assignmentId: string, input: unknown, submit: boolean) {
  const a = await myAssignment(actor, assignmentId);
  if (!a.coiDeclared) throw new AppError("Declare conflicts of interest before scoring");
  if (a.hasConflict) throw new AppError("You declared a conflict and can't score this nomination");
  if (a.score?.lockedAt) throw new AppError("This score is locked");
  const v = parse(scoreSchema, input);
  const criteria = (a.nomination.category.criteria as unknown as Criterion[]) ?? DEFAULT_CRITERIA;
  const missing = criteria.filter((c) => v.scores[c.key] == null);
  if (submit && missing.length) throw new AppError("Score every criterion before submitting", 422, "validation_error", Object.fromEntries(missing.map((m) => [`scores.${m.key}`, "Required"])));
  const totalW = criteria.reduce((s, c) => s + c.weight, 0) || 1;
  const total = Math.round((criteria.reduce((s, c) => s + (v.scores[c.key] ?? 0) * c.weight, 0) / totalW) * 10 * 100) / 100; // 0–100
  const data = { scores: v.scores as Prisma.InputJsonValue, total, comment: v.comment, lockedAt: submit ? new Date() : null };
  await prisma.juryScore.upsert({ where: { assignmentId }, create: { ...data, assignmentId }, update: data });
  if (submit) await audit({ actor, action: "awards.score_submit", summary: `Submitted locked score for ${a.nomination.business.name}`, targetType: "jury_assignment", targetId: assignmentId });
}

/** Aggregate locked scores into a final score per nomination. */
export async function computeResults(actor: Actor, programmeId: string) {
  assertCan(actor, "awards.manage");
  const noms = await prisma.nomination.findMany({ where: { category: { programmeId }, status: { notIn: ["WITHDRAWN", "INELIGIBLE"] } }, include: { assignments: { include: { score: true } } } });
  for (const n of noms) {
    const locked = n.assignments.map((a) => a.score).filter((s): s is NonNullable<typeof s> => !!s?.lockedAt);
    if (!locked.length) continue;
    await prisma.nomination.update({ where: { id: n.id }, data: { finalScore: Math.round((locked.reduce((s, x) => s + x.total, 0) / locked.length) * 100) / 100 } });
  }
  await audit({ actor, action: "awards.compute", summary: "Computed final scores from locked jury scores", targetType: "award_programme", targetId: programmeId });
}

export async function publishResults(actor: Actor, programmeId: string) {
  assertCan(actor, "awards.publish");
  const winners = await prisma.nomination.findMany({ where: { category: { programmeId }, status: "WINNER" }, include: { category: true, business: true } });
  if (!winners.length) throw new AppError("Mark at least one winner before publishing");
  const pending = await prisma.juryScore.count({ where: { lockedAt: null, assignment: { nomination: { category: { programmeId }, status: { in: ["FINALIST", "WINNER"] } } } } });
  if (pending) throw new AppError("Some jury scores for finalists are not submitted yet");
  const p = await prisma.awardProgramme.update({ where: { id: programmeId }, data: { resultsPublishedAt: new Date() } });
  for (const w of winners) {
    if (!(await prisma.certificate.findFirst({ where: { nominationId: w.id } })))
      await prisma.certificate.create({ data: { code: certificateCode(), userId: w.nominatorId, nominationId: w.id, title: `${p.title} — Winner, ${w.category.name}` } });
    await notify(w.nominatorId, "award", "Congratulations!", `${w.business.name} won ${w.category.name} at ${p.title}.`, "/awards");
  }
  const finalists = await prisma.nomination.findMany({ where: { category: { programmeId }, status: "FINALIST" }, include: { category: true, business: true } });
  for (const f of finalists) await notify(f.nominatorId, "award", "Results published", `${f.business.name} was a finalist for ${f.category.name}.`, "/awards");
  await audit({ actor, action: "awards.publish_results", summary: `Published results for ${p.title}`, targetType: "award_programme", targetId: programmeId });
}
