import { prisma, type ContentStatus } from "@ysb/db";
import { audit } from "../audit";
import { AppError, NotFoundError } from "../errors";
import { notify } from "../notify";
import { assertCan, requireActor, type Actor } from "../rbac";
import { certificateCode, paginate, slugify, toPage, uniqueSlug } from "../util";
import { courseSchema, lessonSchema, opportunitySchema, parse } from "../validation";

// ───────── Opportunities ─────────

export async function listOpportunities(f: { type?: string; open?: string; q?: string; page?: string | number }) {
  const { skip, take, page, pageSize } = paginate(f.page, 18);
  const where = {
    status: "PUBLISHED" as ContentStatus,
    deletedAt: null,
    ...(f.type ? { type: f.type } : {}),
    ...(f.open !== "all" ? { OR: [{ deadline: null }, { deadline: { gte: new Date() } }] } : {}),
    ...(f.q ? { title: { contains: f.q.slice(0, 80), mode: "insensitive" as const } } : {}),
  };
  const [items, total] = await Promise.all([prisma.opportunity.findMany({ where, skip, take, orderBy: [{ featured: "desc" }, { deadline: "asc" }] }), prisma.opportunity.count({ where })]);
  return toPage(items, total, page, pageSize);
}

export const getOpportunity = (slug: string) => prisma.opportunity.findFirst({ where: { slug, status: "PUBLISHED", deletedAt: null } });

/** Members track where they've applied (external applications happen on the organiser's site). */
export async function trackApplication(actorIn: Actor | null, opportunityId: string, status = "applied", note?: string) {
  const actor = requireActor(actorIn);
  if (!["applied", "in_review", "accepted", "rejected", "withdrawn"].includes(status)) throw new AppError("Invalid status");
  await prisma.opportunityApplication.upsert({
    where: { opportunityId_userId: { opportunityId, userId: actor.id } },
    create: { opportunityId, userId: actor.id, status, note: note?.slice(0, 500) },
    update: { status, note: note?.slice(0, 500) },
  });
}
export const myApplications = (actor: Actor) => prisma.opportunityApplication.findMany({ where: { userId: actor.id }, include: { opportunity: true }, orderBy: { updatedAt: "desc" } });

export async function saveOpportunity(actor: Actor, id: string | null, input: unknown) {
  assertCan(actor, "opportunities.manage");
  const v = parse(opportunitySchema, input);
  const data = { ...v, eligibility: v.eligibility ?? null, deadline: v.deadline ?? null, externalUrl: v.externalUrl ?? null };
  const o = id
    ? await prisma.opportunity.update({ where: { id }, data })
    : await prisma.opportunity.create({ data: { ...data, status: "DRAFT", slug: await uniqueSlug(slugify(v.title), (s) => prisma.opportunity.findUnique({ where: { slug: s } }).then(Boolean)) } });
  await audit({ actor, action: "opportunities.save", summary: `Saved opportunity “${o.title}”`, targetType: "opportunity", targetId: o.id });
  return o;
}

export async function setOpportunityStatus(actor: Actor, id: string, status: ContentStatus) {
  assertCan(actor, "opportunities.manage");
  const o = await prisma.opportunity.update({ where: { id }, data: { status } });
  await audit({ actor, action: status === "PUBLISHED" ? "opportunities.publish" : "opportunities.unpublish", summary: `${status === "PUBLISHED" ? "Published" : "Unpublished"} opportunity “${o.title}”`, targetType: "opportunity", targetId: id });
  if (status === "PUBLISHED") {
    const users = await prisma.notificationPreference.findMany({ where: { opportunities: true, user: { status: "ACTIVE" } }, select: { userId: true }, take: 5000 });
    for (const u of users) await notify(u.userId, "opportunity", "New opportunity", `${o.title} — ${o.organiser}`, `/opportunities/${o.slug}`);
  }
}

// ───────── Learning hub ─────────

export async function listCourses(f: { level?: string; format?: string; path?: string; q?: string }) {
  return prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      ...(f.level ? { level: f.level } : {}),
      ...(f.format ? { format: f.format } : {}),
      ...(f.path ? { path: { slug: f.path } } : {}),
      ...(f.q ? { title: { contains: f.q.slice(0, 80), mode: "insensitive" } } : {}),
    },
    include: { path: true, _count: { select: { lessons: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export const listPaths = () => prisma.learningPath.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, include: { courses: { where: { status: "PUBLISHED", deletedAt: null }, select: { id: true, slug: true, title: true } } } });

export async function getCourse(slug: string, viewer: Actor | null) {
  const c = await prisma.course.findFirst({ where: { slug, deletedAt: null }, include: { lessons: { orderBy: { sortOrder: "asc" } }, path: true } });
  if (!c || (c.status !== "PUBLISHED" && !viewer?.permissions.has("learning.manage"))) return null;
  const done = viewer ? await prisma.learningProgress.findMany({ where: { userId: viewer.id, courseId: c.id }, select: { lessonId: true } }) : [];
  return { course: c, completed: new Set(done.map((d) => d.lessonId)) };
}

export async function completeLesson(actorIn: Actor | null, lessonId: string) {
  const actor = requireActor(actorIn);
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { course: { include: { _count: { select: { lessons: true } } } } } });
  if (!lesson || lesson.course.status !== "PUBLISHED") throw new NotFoundError("Lesson");
  await prisma.learningProgress.upsert({ where: { userId_lessonId: { userId: actor.id, lessonId } }, create: { userId: actor.id, lessonId, courseId: lesson.courseId }, update: {} });
  const done = await prisma.learningProgress.count({ where: { userId: actor.id, courseId: lesson.courseId } });
  if (done >= lesson.course._count.lessons && lesson.course.certificateEnabled && !(await prisma.certificate.findFirst({ where: { userId: actor.id, courseId: lesson.courseId } }))) {
    await prisma.certificate.create({ data: { code: certificateCode(), userId: actor.id, courseId: lesson.courseId, title: `Course completed — ${lesson.course.title}` } });
    await notify(actor.id, "application_status", "Course completed", `You completed ${lesson.course.title}. Your certificate is in your dashboard.`, "/dashboard/certificates");
  }
  return { done, total: lesson.course._count.lessons };
}

export async function myLearning(actor: Actor) {
  const rows = await prisma.learningProgress.groupBy({ by: ["courseId"], where: { userId: actor.id }, _count: true });
  const courses = await prisma.course.findMany({ where: { id: { in: rows.map((r) => r.courseId) } }, include: { _count: { select: { lessons: true } } } });
  return courses.map((c) => ({ course: c, done: rows.find((r) => r.courseId === c.id)?._count ?? 0, total: c._count.lessons }));
}

export async function saveCourse(actor: Actor, id: string | null, input: unknown) {
  assertCan(actor, "learning.manage");
  const v = parse(courseSchema, input);
  const data = { ...v, pathId: v.pathId ?? null, resourceUrl: v.resourceUrl ?? null };
  const c = id ? await prisma.course.update({ where: { id }, data }) : await prisma.course.create({ data: { ...data, status: "DRAFT", slug: await uniqueSlug(slugify(v.title), (s) => prisma.course.findUnique({ where: { slug: s } }).then(Boolean)) } });
  await audit({ actor, action: "learning.course_save", summary: `Saved course “${c.title}”`, targetType: "course", targetId: c.id });
  return c;
}

export async function setCourseStatus(actor: Actor, id: string, status: ContentStatus) {
  assertCan(actor, "learning.manage");
  const c = await prisma.course.update({ where: { id }, data: { status } });
  await audit({ actor, action: status === "PUBLISHED" ? "learning.publish" : "learning.unpublish", summary: `${status === "PUBLISHED" ? "Published" : "Unpublished"} course “${c.title}”`, targetType: "course", targetId: id });
}

export async function saveLesson(actor: Actor, courseId: string, id: string | null, input: unknown) {
  assertCan(actor, "learning.manage");
  const v = parse(lessonSchema, input);
  const data = { ...v, videoUrl: v.videoUrl ?? null };
  if (id) await prisma.lesson.update({ where: { id }, data });
  else await prisma.lesson.create({ data: { ...data, courseId, sortOrder: await prisma.lesson.count({ where: { courseId } }) } });
  await audit({ actor, action: "learning.lesson_save", summary: `Saved lesson “${v.title}”`, targetType: "course", targetId: courseId });
}

export async function deleteLesson(actor: Actor, id: string) {
  assertCan(actor, "learning.manage");
  const l = await prisma.lesson.delete({ where: { id } });
  await audit({ actor, action: "learning.lesson_delete", summary: `Deleted lesson “${l.title}”`, targetType: "course", targetId: l.courseId });
}

export async function savePath(actor: Actor, id: string | null, input: { title: string; summary: string; status?: ContentStatus }) {
  assertCan(actor, "learning.manage");
  if (!input.title || input.title.length < 3) throw new AppError("Title is required", 422, "validation_error", { title: "Required" });
  const data = { title: input.title.slice(0, 160), summary: (input.summary ?? "").slice(0, 500), status: input.status ?? "PUBLISHED" };
  if (id) await prisma.learningPath.update({ where: { id }, data });
  else await prisma.learningPath.create({ data: { ...data, slug: await uniqueSlug(slugify(input.title), (s) => prisma.learningPath.findUnique({ where: { slug: s } }).then(Boolean)), sortOrder: await prisma.learningPath.count() } });
  await audit({ actor, action: "learning.path_save", summary: `Saved learning path “${input.title}”` });
}

export async function learningStats(actor: Actor) {
  assertCan(actor, "learning.manage");
  const courses = await prisma.course.findMany({ where: { deletedAt: null }, include: { _count: { select: { lessons: true } } } });
  const progress = await prisma.learningProgress.groupBy({ by: ["courseId", "userId"], _count: true });
  return courses.map((c) => {
    const learners = progress.filter((p) => p.courseId === c.id);
    return { course: c, learners: learners.length, completed: learners.filter((l) => l._count >= c._count.lessons && c._count.lessons > 0).length };
  });
}
