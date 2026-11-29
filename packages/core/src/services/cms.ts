/**
 * CMS workflow and content modules.
 *
 * Pages, news and stories share one publishing workflow:
 *   DRAFT → REVIEW → APPROVED → SCHEDULED | PUBLISHED, and ARCHIVED (offline).
 * The status describes the working copy. Whether an item is live is `publishedAt != null` and not
 * ARCHIVED, so a live item can carry pending edits (status DRAFT/REVIEW/APPROVED/SCHEDULED) while
 * visitors keep seeing the last published version. Pending edits live in `PageSection.draftData`
 * (pages) and `draft` (news/stories) and are applied when the item is published.
 *
 * Every permission check happens here, on the server.
 */
import { createHash } from "node:crypto";
import { prisma, Prisma, type ContentStatus, type Visibility } from "@ysb/db";
import { audit } from "../audit";
import { BLOCKABLE_TYPES, cleanSectionData, cleanSectionStyles, PAGE_TEMPLATES, SECTION_TYPE_MAP } from "../cms-types";
import { AppError, ForbiddenError, NotFoundError, ValidationError } from "../errors";
import { assertCan, requireActor, type Actor } from "../rbac";
import { deleteFile, IMAGE_TYPES, putFile, DOC_TYPES } from "../storage";
import { slugify, uniqueSlug } from "../util";
import { articleSchema, faqSchema, mediaMetaSchema, pageSchema, parse, partnerSchema, seoSchema, testimonialSchema } from "../validation";
import { getSetting } from "./settings";

export type ContentKind = "page" | "news" | "story";
export const KIND_LABEL: Record<ContentKind, string> = { page: "page", news: "news article", story: "story" };

/** Prisma filter for items visitors may see. */
export const LIVE = { publishedAt: { not: null }, status: { not: "ARCHIVED" as ContentStatus }, deletedAt: null } as const;

type Row = { id: string; title: string; slug: string; status: ContentStatus; publishedAt: Date | null; scheduledAt: Date | null };

async function load(kind: ContentKind, id: string): Promise<Row> {
  const row =
    kind === "page"
      ? await prisma.page.findFirst({ where: { id, deletedAt: null } })
      : kind === "news"
        ? await prisma.newsArticle.findFirst({ where: { id, deletedAt: null } })
        : await prisma.story.findFirst({ where: { id, deletedAt: null } });
  if (!row) throw new NotFoundError(KIND_LABEL[kind]);
  return row;
}

async function update(kind: ContentKind, id: string, data: Record<string, unknown>, tx: Prisma.TransactionClient = prisma) {
  if (kind === "page") return tx.page.update({ where: { id }, data });
  if (kind === "news") return tx.newsArticle.update({ where: { id }, data });
  return tx.story.update({ where: { id }, data });
}

export const isLive = (r: { publishedAt: Date | null; status: ContentStatus }) => !!r.publishedAt && r.status !== "ARCHIVED";

// ───────── Scheduled publishing ─────────

let lastDueCheck = 0;
/**
 * Publishes items whose scheduled time has passed. Called (throttled) from public reads, and by
 * `npx tsx packages/db/scripts/publish-scheduled.ts` for a cron job.
 */
export async function publishDue(force = false) {
  const now = Date.now();
  if (!force && now - lastDueCheck < 30_000) return 0;
  lastDueCheck = now;
  const where = { status: "SCHEDULED" as ContentStatus, scheduledAt: { lte: new Date() }, deletedAt: null };
  const [pages, news, stories] = await Promise.all([
    prisma.page.findMany({ where, select: { id: true } }),
    prisma.newsArticle.findMany({ where, select: { id: true } }),
    prisma.story.findMany({ where, select: { id: true } }),
  ]);
  const jobs: [ContentKind, string][] = [...pages.map((p) => ["page", p.id] as [ContentKind, string]), ...news.map((p) => ["news", p.id] as [ContentKind, string]), ...stories.map((p) => ["story", p.id] as [ContentKind, string])];
  for (const [kind, id] of jobs) {
    await applyPublish(kind, id, null);
    await audit({ action: "content.scheduled_publish", summary: `Scheduled ${KIND_LABEL[kind]} went live`, targetType: kind, targetId: id });
  }
  return jobs.length;
}

/** Makes the working copy live: applies pending edits, sets PUBLISHED, records a revision. */
async function applyPublish(kind: ContentKind, id: string, actor: Actor | null) {
  const row = await load(kind, id);
  const when = row.status === "SCHEDULED" && row.scheduledAt ? row.scheduledAt : new Date();
  await prisma.$transaction(async (tx) => {
    if (kind === "page") {
      const drafts = await tx.pageSection.findMany({ where: { pageId: id } });
      for (const s of drafts)
        if (s.draftData !== null || s.draftStyles !== null || s.status !== "PUBLISHED")
          await tx.pageSection.update({
            where: { id: s.id },
            data: {
              data: (s.draftData ?? s.data) as Prisma.InputJsonValue,
              draftData: Prisma.DbNull,
              ...(s.draftStyles !== null ? { styles: s.draftStyles as Prisma.InputJsonValue, draftStyles: Prisma.DbNull } : {}),
              status: "PUBLISHED",
            },
          });
    } else {
      const art = kind === "news" ? await tx.newsArticle.findUniqueOrThrow({ where: { id } }) : await tx.story.findUniqueOrThrow({ where: { id } });
      if (art.draft) await update(kind, id, { ...(art.draft as object), draft: Prisma.DbNull }, tx);
    }
    await update(kind, id, { status: "PUBLISHED", publishedAt: row.publishedAt ?? when, scheduledAt: null, reviewNote: null }, tx);
  });
  await snapshot(kind, id, "Published", actor);
}

// ───────── Workflow transitions ─────────

export type Transition = "submit" | "withdraw" | "approve" | "return" | "publish" | "schedule" | "unschedule" | "unpublish" | "archive" | "restore";

export async function needsApproval(actor: Actor) {
  const cms = await getSetting("cms");
  return cms.requireApproval && !actor.permissions.has("content.review");
}

export async function transition(actorIn: Actor, kind: ContentKind, id: string, op: Transition, opts: { note?: string; scheduledAt?: Date | string | null } = {}) {
  const actor = requireActor(actorIn);
  const row = await load(kind, id);
  const label = `${KIND_LABEL[kind]} “${row.title}”`;
  const note = opts.note?.trim().slice(0, 1000) || null;
  const from = row.status;
  const bad = (msg: string) => new AppError(msg, 409);

  switch (op) {
    case "submit":
      assertCan(actor, "content.edit");
      if (from !== "DRAFT") throw bad("Only drafts can be submitted for review");
      await update(kind, id, { status: "REVIEW", reviewNote: null });
      await audit({ actor, action: "content.submit", summary: `Submitted ${label} for review`, targetType: kind, targetId: id });
      return;
    case "withdraw":
      assertCan(actor, "content.edit");
      if (from !== "REVIEW" && from !== "APPROVED") throw bad("Nothing to withdraw");
      await update(kind, id, { status: "DRAFT" });
      await audit({ actor, action: "content.withdraw", summary: `Withdrew ${label} from review`, targetType: kind, targetId: id });
      return;
    case "approve":
      assertCan(actor, "content.review");
      if (from !== "REVIEW") throw bad("Only items in review can be approved");
      await update(kind, id, { status: "APPROVED", reviewNote: note });
      await audit({ actor, action: "content.approve", summary: `Approved ${label}`, targetType: kind, targetId: id, meta: note ? { note } : undefined });
      return;
    case "return":
      assertCan(actor, "content.review");
      if (from !== "REVIEW" && from !== "APPROVED") throw bad("Only items in review can be returned");
      if (!note) throw new ValidationError({ note: "Tell the author what to change" });
      await update(kind, id, { status: "DRAFT", reviewNote: note });
      await audit({ actor, action: "content.return", summary: `Returned ${label} with notes`, targetType: kind, targetId: id, meta: { note } });
      return;
    case "publish":
    case "schedule": {
      assertCan(actor, "content.publish");
      if (from === "PUBLISHED" && op === "publish") throw bad("Already published with no pending changes");
      if (from !== "APPROVED" && (await needsApproval(actor))) throw new ForbiddenError("This needs a reviewer's approval before it can go live. Submit it for review.");
      if (op === "publish") {
        await applyPublish(kind, id, actor);
        await audit({ actor, action: "content.publish", summary: `Published ${label}`, targetType: kind, targetId: id });
        return;
      }
      const at = opts.scheduledAt ? new Date(opts.scheduledAt) : null;
      if (!at || Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) throw new ValidationError({ scheduledAt: "Choose a date and time at least a minute from now" });
      await update(kind, id, { status: "SCHEDULED", scheduledAt: at });
      await audit({ actor, action: "content.schedule", summary: `Scheduled ${label} for ${at.toISOString()}`, targetType: kind, targetId: id });
      return;
    }
    case "unschedule":
      assertCan(actor, "content.publish");
      if (from !== "SCHEDULED") throw bad("This item is not scheduled");
      await update(kind, id, { status: "APPROVED", scheduledAt: null });
      await audit({ actor, action: "content.unschedule", summary: `Cancelled the schedule for ${label}`, targetType: kind, targetId: id });
      return;
    case "unpublish":
      assertCan(actor, "content.publish");
      if (!isLive(row)) throw bad("This item is not live");
      if (kind === "page" && (await prisma.page.findUnique({ where: { id } }))?.slug === "home") throw bad("The homepage can't be taken offline");
      await update(kind, id, { status: "DRAFT", publishedAt: null, scheduledAt: null });
      await audit({ actor, action: "content.unpublish", summary: `Unpublished ${label}`, targetType: kind, targetId: id });
      return;
    case "archive":
      assertCan(actor, "content.publish");
      if (kind === "page" && (await prisma.page.findUnique({ where: { id } }))?.slug === "home") throw bad("The homepage can't be archived");
      await update(kind, id, { status: "ARCHIVED", publishedAt: null, scheduledAt: null });
      await audit({ actor, action: "content.archive", summary: `Archived ${label}`, targetType: kind, targetId: id });
      return;
    case "restore":
      assertCan(actor, "content.publish");
      if (from !== "ARCHIVED") throw bad("Only archived items can be restored");
      await update(kind, id, { status: "DRAFT" });
      await audit({ actor, action: "content.unarchive", summary: `Restored ${label} from the archive as a draft`, targetType: kind, targetId: id });
      return;
  }
}

/** After an edit, an item that was approved, scheduled or published goes back to draft (pending changes). */
export async function markEdited(kind: ContentKind, id: string, tx: Prisma.TransactionClient = prisma) {
  const row = kind === "page" ? await tx.page.findUnique({ where: { id } }) : kind === "news" ? await tx.newsArticle.findUnique({ where: { id } }) : await tx.story.findUnique({ where: { id } });
  if (row && ["APPROVED", "SCHEDULED", "PUBLISHED"].includes(row.status)) await update(kind, id, { status: "DRAFT", scheduledAt: null }, tx);
}

/** Edits to a live item that take effect immediately (SEO, ordering, visibility) need publish rights. */
export async function assertCanChangeLive(actor: Actor, kind: ContentKind, id: string) {
  const row = await load(kind, id);
  if (isLive(row)) assertCan(actor, "content.publish");
  else assertCan(actor, "content.edit");
  return row;
}

/** Review queue for the Admin Panel. */
export async function workflowQueue(actor: Actor) {
  assertCan(actor, "content.view");
  const where = { status: { in: ["REVIEW", "APPROVED", "SCHEDULED"] as ContentStatus[] }, deletedAt: null };
  const sel = { id: true, title: true, slug: true, status: true, updatedAt: true, scheduledAt: true, reviewNote: true, publishedAt: true } as const;
  const [pages, news, stories] = await Promise.all([prisma.page.findMany({ where, select: sel }), prisma.newsArticle.findMany({ where, select: sel }), prisma.story.findMany({ where, select: sel })]);
  return [...pages.map((r) => ({ ...r, kind: "page" as const })), ...news.map((r) => ({ ...r, kind: "news" as const })), ...stories.map((r) => ({ ...r, kind: "story" as const }))].sort((a, b) => +a.updatedAt - +b.updatedAt);
}

// ───────── Revisions ─────────

async function snapshot(kind: ContentKind | "policy", id: string, label: string, actor: Actor | null) {
  let snap: unknown;
  if (kind === "page") {
    const p = await prisma.page.findUniqueOrThrow({ where: { id }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
    snap = {
      title: p.title, seoTitle: p.seoTitle, seoDescription: p.seoDescription, ogTitle: p.ogTitle, ogDescription: p.ogDescription, ogImageKey: p.ogImageKey, canonicalUrl: p.canonicalUrl, noIndex: p.noIndex, visibility: p.visibility,
      sections: p.sections.map((s) => ({ key: s.key, type: s.type, data: s.data, styles: s.styles, visible: s.visible, sortOrder: s.sortOrder })),
    };
  } else if (kind === "policy") {
    const p = await prisma.policy.findUniqueOrThrow({ where: { id } });
    snap = { title: p.title, summary: p.summary, body: p.body, version: p.version };
  } else {
    const a = kind === "news" ? await prisma.newsArticle.findUniqueOrThrow({ where: { id } }) : await prisma.story.findUniqueOrThrow({ where: { id } });
    snap = articleFields(a);
  }
  await prisma.contentRevision.create({ data: { entityType: kind, entityId: id, label, snapshot: snap as Prisma.InputJsonValue, createdById: actor?.id ?? null } });
}
export { snapshot as recordRevision };

const ARTICLE_FIELDS = ["title", "excerpt", "body", "category", "authorName", "featured", "coverKey", "seoTitle", "seoDescription", "ogImageKey", "canonicalUrl", "noIndex"] as const;
function articleFields(a: Record<string, unknown>) {
  return Object.fromEntries(ARTICLE_FIELDS.map((k) => [k, a[k] ?? null]));
}

export async function listRevisions(actor: Actor, kind: ContentKind | "policy", id: string) {
  assertCan(actor, "content.view");
  return prisma.contentRevision.findMany({ where: { entityType: kind, entityId: id }, orderBy: { createdAt: "desc" }, take: 30, include: { createdBy: { select: { email: true, profile: { select: { fullName: true } } } } } });
}

/**
 * Restores a revision into the working copy. Pages and live articles get the old content as
 * pending edits (visitors see no change until it's published again); a snapshot of the current
 * state is taken first, so a restore can itself be undone.
 */
export async function restoreRevision(actorIn: Actor, revisionId: string) {
  const actor = assertCan(actorIn, "content.edit");
  const rev = await prisma.contentRevision.findUnique({ where: { id: revisionId } });
  if (!rev) throw new NotFoundError("Revision");
  const kind = rev.entityType as ContentKind | "policy";
  const snap = rev.snapshot as Record<string, unknown>;
  if (kind === "policy") {
    assertCan(actor, "content.publish");
    await snapshot("policy", rev.entityId, "Before restore", actor);
    await prisma.policy.update({ where: { id: rev.entityId }, data: { title: String(snap.title), summary: (snap.summary as string) ?? null, body: String(snap.body), version: String(snap.version) } });
  } else if (kind === "page") {
    const page = await prisma.page.findUniqueOrThrow({ where: { id: rev.entityId }, include: { sections: true } });
    await snapshot("page", page.id, "Before restore", actor);
    const meta = { title: snap.title, seoTitle: snap.seoTitle, seoDescription: snap.seoDescription, ogTitle: snap.ogTitle, ogDescription: snap.ogDescription, ogImageKey: snap.ogImageKey, canonicalUrl: snap.canonicalUrl, noIndex: !!snap.noIndex } as Record<string, unknown>;
    await prisma.$transaction(async (tx) => {
      if (!isLive(page) || actor.permissions.has("content.publish")) await tx.page.update({ where: { id: page.id }, data: meta });
      for (const s of (snap.sections as { key: string; type: string; data: Prisma.InputJsonValue; visible: boolean; sortOrder: number }[]) ?? []) {
        if (!SECTION_TYPE_MAP[s.type]) continue;
        const existing = page.sections.find((x) => x.key === s.key);
        if (existing) await tx.pageSection.update({ where: { id: existing.id }, data: { draftData: s.data } });
        else await tx.pageSection.create({ data: { pageId: page.id, key: s.key, type: s.type, data: s.data, draftData: s.data, status: "DRAFT", visible: s.visible, sortOrder: s.sortOrder } });
      }
      await markEdited("page", page.id, tx);
    });
  } else {
    const a = await load(kind, rev.entityId);
    await snapshot(kind, a.id, "Before restore", actor);
    const fields = articleFields(snap);
    if (isLive(a)) await update(kind, a.id, { draft: fields as Prisma.InputJsonValue });
    else await update(kind, a.id, fields);
    await markEdited(kind, a.id);
  }
  await audit({ actor, action: "content.restore", summary: `Restored a ${rev.label.toLowerCase()} revision from ${rev.createdAt.toISOString().slice(0, 16).replace("T", " ")}`, targetType: kind, targetId: rev.entityId });
  return rev;
}

// ───────── Pages: create from template, duplicate, SEO ─────────

export async function createPageFromTemplate(actorIn: Actor, input: Record<string, unknown>) {
  const actor = assertCan(actorIn, "content.edit");
  const v = parse(pageSchema, input);
  if (await prisma.page.findUnique({ where: { slug: v.slug } })) throw new ValidationError({ slug: "Already in use" });
  const tplKey = String(input.template ?? "blank");
  const dbTpl = await prisma.pageTemplate.findFirst({ where: { OR: [{ id: tplKey }, { slug: tplKey }] } });
  const tplSections: { type: string; data: Record<string, unknown>; styles?: Record<string, unknown> }[] = dbTpl
    ? ((dbTpl.sections as { type: string; data: Record<string, unknown>; styles?: Record<string, unknown> }[]) ?? [])
    : (PAGE_TEMPLATES[tplKey] ?? PAGE_TEMPLATES.blank).sections;
  const tplLabel = dbTpl?.name ?? (PAGE_TEMPLATES[tplKey] ?? PAGE_TEMPLATES.blank).label;
  const visibility: Visibility = input.visibility === "MEMBERS" ? "MEMBERS" : input.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC";
  const sections = tplSections
    .filter((s) => SECTION_TYPE_MAP[s.type])
    .map((s, i) => {
      const data = cleanSectionData(s.type, { ...s.data, ...(s.type === "pageHeader" ? { title: v.title } : {}) }) as Prisma.InputJsonValue;
      const styles = s.styles ? (cleanSectionStyles(s.styles) as Prisma.InputJsonValue) : undefined;
      return { key: `${s.type}-${i}`, type: s.type, data, draftData: data, ...(styles ? { styles, draftStyles: styles } : {}), status: "DRAFT" as ContentStatus, sortOrder: i };
    });
  const page = await prisma.page.create({ data: { ...v, template: dbTpl?.slug ?? (PAGE_TEMPLATES[tplKey] ? tplKey : "blank"), visibility, status: "DRAFT", sections: { create: sections } } });
  await audit({ actor, action: "content.page_create", summary: `Created page “${v.title}” (${tplLabel})`, targetType: "page", targetId: page.id });
  return page;
}

export async function duplicatePage(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.edit");
  const src = await prisma.page.findFirst({ where: { id, deletedAt: null }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!src) throw new NotFoundError("Page");
  const slug = await uniqueSlug(`${src.slug}-copy`.slice(0, 54), (s) => prisma.page.findUnique({ where: { slug: s } }).then(Boolean));
  const page = await prisma.page.create({
    data: {
      slug, title: `${src.title} (copy)`, seoTitle: src.seoTitle, seoDescription: src.seoDescription, ogTitle: src.ogTitle, ogDescription: src.ogDescription, ogImageKey: src.ogImageKey, noIndex: src.noIndex, template: src.template, status: "DRAFT",
      sections: { create: src.sections.map((s) => { const d = (s.draftData ?? s.data) as Prisma.InputJsonValue; return { key: s.key, type: s.type, data: d, draftData: d, status: "DRAFT" as ContentStatus, visible: s.visible, sortOrder: s.sortOrder }; }) },
    },
  });
  await audit({ actor, action: "content.page_duplicate", summary: `Duplicated page “${src.title}” as /${slug}`, targetType: "page", targetId: page.id });
  return page;
}

export async function updatePageSeo(actorIn: Actor, id: string, input: Record<string, unknown>) {
  const actor = requireActor(actorIn);
  const page = await assertCanChangeLive(actor, "page", id);
  const v = parse(seoSchema, input);
  const title = String(input.title ?? "").trim().slice(0, 160) || page.title;
  const data: Record<string, unknown> = { title, seoTitle: v.seoTitle ?? null, seoDescription: v.seoDescription ?? null, ogTitle: v.ogTitle ?? null, ogDescription: v.ogDescription ?? null, ogImageKey: v.ogImageKey ?? null, canonicalUrl: v.canonicalUrl ?? null, noIndex: v.noIndex };
  if (input.visibility && ["PUBLIC", "MEMBERS", "PRIVATE"].includes(String(input.visibility))) data.visibility = String(input.visibility);
  const page2 = await prisma.page.findUniqueOrThrow({ where: { id } });
  if (input.slug !== undefined && String(input.slug) !== page2.slug) {
    if (page2.isSystem) throw new ValidationError({ slug: "System page addresses are fixed" });
    const slug = String(input.slug).trim().toLowerCase();
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) throw new ValidationError({ slug: "Use lowercase letters, numbers and dashes" });
    if (await prisma.page.findUnique({ where: { slug } })) throw new ValidationError({ slug: "Already in use" });
    data.slug = slug;
  }
  await prisma.page.update({ where: { id }, data });
  await audit({ actor, action: "content.page_seo", summary: `Updated settings and SEO for page “${title}”`, targetType: "page", targetId: id });
}

export async function deletePage(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.publish");
  const page = await prisma.page.findUniqueOrThrow({ where: { id } });
  if (page.isSystem) throw new AppError("System pages can be unpublished but not deleted");
  await prisma.page.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED", publishedAt: null, slug: `${page.slug}--deleted-${Date.now()}` } });
  await audit({ actor, action: "content.page_delete", summary: `Deleted page “${page.title}”`, targetType: "page", targetId: id });
}

// ───────── Articles (news & stories) ─────────

/** Saves an article. Edits to a live article are stored as pending changes until published. */
export async function saveArticleFields(actorIn: Actor, kind: "news" | "story", id: string | null, fields: Record<string, unknown>) {
  const actor = assertCan(actorIn, "content.edit");
  const seo = parse(seoSchema, fields);
  const a = parse(articleSchema, fields);
  const data: Record<string, unknown> = { title: a.title, excerpt: a.excerpt, body: a.body, category: a.category, authorName: a.authorName, featured: a.featured, coverKey: a.coverKey ?? null, seoTitle: seo.seoTitle ?? null, seoDescription: seo.seoDescription ?? null, ogImageKey: seo.ogImageKey ?? null, canonicalUrl: seo.canonicalUrl ?? null, noIndex: seo.noIndex };
  if (!id) {
    const exists = (s: string) => (kind === "story" ? prisma.story.findUnique({ where: { slug: s } }) : prisma.newsArticle.findUnique({ where: { slug: s } })).then(Boolean);
    const slug = await uniqueSlug(slugify(String(data.title)), exists);
    const row = kind === "story" ? await prisma.story.create({ data: { ...(data as object), slug, status: "DRAFT", authorId: actor.id } as never }) : await prisma.newsArticle.create({ data: { ...(data as object), slug, status: "DRAFT", authorId: actor.id } as never });
    await audit({ actor, action: `content.${kind}_create`, summary: `Created ${KIND_LABEL[kind]} “${data.title}”`, targetType: kind, targetId: row.id });
    return row;
  }
  const row = await load(kind, id);
  if (row.status === "ARCHIVED") throw new AppError("Restore this item from the archive before editing it", 409);
  if (isLive(row)) await update(kind, id, { draft: data as Prisma.InputJsonValue });
  else await update(kind, id, data);
  await markEdited(kind, id);
  await audit({ actor, action: `content.${kind}_save`, summary: `${isLive(row) ? "Saved pending changes to" : "Updated"} ${KIND_LABEL[kind]} “${data.title}”`, targetType: kind, targetId: id });
  return row;
}

/** Working copy of an article for the editor and preview: pending edits merged over the live fields. */
export async function articleWorkingCopy(kind: "news" | "story", id: string) {
  const a = kind === "news" ? await prisma.newsArticle.findFirst({ where: { id, deletedAt: null } }) : await prisma.story.findFirst({ where: { id, deletedAt: null } });
  if (!a) return null;
  return { ...a, ...((a.draft as object) ?? {}), hasPendingChanges: !!a.draft };
}

export async function discardArticleChanges(actorIn: Actor, kind: "news" | "story", id: string) {
  const actor = assertCan(actorIn, "content.edit");
  const a = await load(kind, id);
  await update(kind, id, { draft: Prisma.DbNull, ...(isLive(a) ? { status: "PUBLISHED", scheduledAt: null } : {}) });
  await audit({ actor, action: "content.discard", summary: `Discarded pending changes to ${KIND_LABEL[kind]} “${a.title}”`, targetType: kind, targetId: id });
}

export async function deleteArticle(actorIn: Actor, kind: "news" | "story", id: string) {
  const actor = assertCan(actorIn, "content.publish");
  const a = await load(kind, id);
  await update(kind, id, { deletedAt: new Date(), status: "ARCHIVED", publishedAt: null });
  await audit({ actor, action: "content.delete", summary: `Deleted ${KIND_LABEL[kind]} “${a.title}”`, targetType: kind, targetId: id });
}


// ───────── Preview tokens for articles ─────────
// Pages use content.signPreview(slug). Articles use the same signer with a "news:" / "story:" prefix.

// ───────── Reusable blocks ─────────

export async function listBlocks(actor: Actor, f: { q?: string; category?: string } = {}) {
  assertCan(actor, "content.view");
  return prisma.contentBlock.findMany({
    where: {
      ...(f.category ? { category: f.category } : {}),
      ...(f.q ? { OR: [{ name: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }] } : {}),
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

export async function saveBlock(actorIn: Actor, id: string | null, input: { name?: string; category?: string; description?: string; type?: string; data?: Record<string, unknown> }) {
  // Blocks are live wherever they're placed, so changing one is a publishing action.
  const actor = assertCan(actorIn, "content.publish");
  const name = String(input.name ?? "").trim().slice(0, 120);
  if (name.length < 2) throw new ValidationError({ name: "Give the block a name" });
  const category = String(input.category ?? "General").trim().slice(0, 60) || "General";
  const description = input.description !== undefined ? String(input.description ?? "").trim().slice(0, 300) || null : undefined;
  if (id) {
    const b = await prisma.contentBlock.findUniqueOrThrow({ where: { id } });
    await prisma.contentRevision.create({
      data: { entityType: "block", entityId: id, label: "Before update", snapshot: { name: b.name, category: b.category, data: b.data } as Prisma.InputJsonValue, createdById: actor.id },
    });
    await prisma.contentBlock.update({
      where: { id },
      data: {
        name,
        category,
        ...(description !== undefined ? { description } : {}),
        data: cleanSectionData(b.type, input.data ?? (b.data as Record<string, unknown>)) as Prisma.InputJsonValue,
      },
    });
    await audit({ actor, action: "content.block_save", summary: `Updated reusable block “${name}”`, targetType: "block", targetId: id });
    return b;
  }
  const type = String(input.type ?? "");
  if (!BLOCKABLE_TYPES.includes(type)) throw new ValidationError({ type: "Choose a block type" });
  const initialData = input.data ? cleanSectionData(type, input.data) : cleanSectionData(type, { title: name });
  const b = await prisma.contentBlock.create({ data: { name, category, description: description ?? null, type, data: initialData as Prisma.InputJsonValue } });
  await audit({ actor, action: "content.block_create", summary: `Created reusable block “${name}”`, targetType: "block", targetId: b.id });
  return b;
}

export async function duplicateBlock(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.publish");
  const src = await prisma.contentBlock.findUniqueOrThrow({ where: { id } });
  const copy = await prisma.contentBlock.create({
    data: { name: `${src.name} (copy)`, category: src.category, description: src.description, type: src.type, data: src.data as Prisma.InputJsonValue },
  });
  await audit({ actor, action: "content.block_duplicate", summary: `Duplicated reusable block “${src.name}”`, targetType: "block", targetId: copy.id });
  return copy;
}

export async function blockUsagePages(blockId: string) {
  return prisma.$queryRaw<{ pageId: string; title: string; slug: string }[]>`
    SELECT DISTINCT p.id AS "pageId", p.title, p.slug
    FROM "PageSection" s JOIN "Page" p ON p.id = s."pageId"
    WHERE s.type = 'block' AND p."deletedAt" IS NULL
      AND (s.data->>'blockId' = ${blockId} OR s."draftData"->>'blockId' = ${blockId})
    ORDER BY p.title ASC`;
}

// ───────── Page templates (DB-backed + built-in) ─────────

export async function listTemplates(actor: Actor) {
  assertCan(actor, "content.view");
  return prisma.pageTemplate.findMany({ orderBy: [{ isDefault: "desc" }, { category: "asc" }, { name: "asc" }] });
}

export async function savePageAsTemplate(actorIn: Actor, pageId: string, input: { name?: string; category?: string; description?: string; isDefault?: boolean }) {
  const actor = assertCan(actorIn, "content.edit");
  const page = await prisma.page.findFirst({ where: { id: pageId, deletedAt: null }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!page) throw new NotFoundError("Page");
  const name = String(input.name ?? "").trim().slice(0, 120) || `${page.title} template`;
  const category = String(input.category ?? "General").trim().slice(0, 60) || "General";
  const slug = await uniqueSlug(slugify(name), (s) => prisma.pageTemplate.findUnique({ where: { slug: s } }).then(Boolean));
  const sections = page.sections.map((s) => ({
    type: s.type,
    data: (s.draftData ?? s.data) as Record<string, unknown>,
    ...(s.draftStyles ?? s.styles ? { styles: (s.draftStyles ?? s.styles) as Record<string, unknown> } : {}),
  }));
  if (input.isDefault) await prisma.pageTemplate.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  const tpl = await prisma.pageTemplate.create({
    data: { slug, name, category, description: input.description?.trim().slice(0, 300) || null, sections: sections as unknown as Prisma.InputJsonValue, isDefault: !!input.isDefault, createdById: actor.id },
  });
  await audit({ actor, action: "content.template_create", summary: `Saved page “${page.title}” as template “${name}”`, targetType: "template", targetId: tpl.id });
  return tpl;
}

export async function updateTemplate(actorIn: Actor, id: string, input: { name?: string; category?: string; description?: string; isDefault?: boolean }) {
  const actor = assertCan(actorIn, "content.edit");
  const existing = await prisma.pageTemplate.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Template");
  const name = String(input.name ?? existing.name).trim().slice(0, 120);
  if (name.length < 2) throw new ValidationError({ name: "Give the template a name" });
  const category = String(input.category ?? existing.category).trim().slice(0, 60) || "General";
  if (input.isDefault) await prisma.pageTemplate.updateMany({ where: { isDefault: true, id: { not: id } }, data: { isDefault: false } });
  const tpl = await prisma.pageTemplate.update({
    where: { id },
    data: { name, category, description: input.description?.trim().slice(0, 300) || null, isDefault: !!input.isDefault },
  });
  await audit({ actor, action: "content.template_update", summary: `Updated template “${name}”`, targetType: "template", targetId: id });
  return tpl;
}

export async function duplicateTemplate(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.edit");
  const src = await prisma.pageTemplate.findUnique({ where: { id } });
  if (!src) throw new NotFoundError("Template");
  const slug = await uniqueSlug(`${src.slug}-copy`, (s) => prisma.pageTemplate.findUnique({ where: { slug: s } }).then(Boolean));
  const copy = await prisma.pageTemplate.create({
    data: { slug, name: `${src.name} (copy)`, category: src.category, description: src.description, sections: src.sections as Prisma.InputJsonValue, isDefault: false, isSystem: false, createdById: actor.id },
  });
  await audit({ actor, action: "content.template_duplicate", summary: `Duplicated template “${src.name}”`, targetType: "template", targetId: copy.id });
  return copy;
}

export async function deleteTemplate(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.publish");
  const tpl = await prisma.pageTemplate.findUnique({ where: { id } });
  if (!tpl) throw new NotFoundError("Template");
  if (tpl.isSystem) throw new AppError("System templates cannot be deleted", 409);
  await prisma.pageTemplate.delete({ where: { id } });
  await audit({ actor, action: "content.template_delete", summary: `Deleted template “${tpl.name}”`, targetType: "template", targetId: id });
}

export async function importTemplate(actorIn: Actor, rawJson: string) {
  const actor = assertCan(actorIn, "content.edit");
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new ValidationError({ json: "Invalid JSON" });
  }
  if (!parsed || typeof parsed !== "object") throw new ValidationError({ json: "Template JSON must be an object" });
  const obj = parsed as Record<string, unknown>;
  const name = String(obj.name ?? "").trim().slice(0, 120);
  if (name.length < 2) throw new ValidationError({ json: "Template JSON must include a valid name" });
  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  if (!rawSections.length || rawSections.length > 40) throw new ValidationError({ json: "Template must include between 1 and 40 sections" });
  const cleanedSections = rawSections.map((item) => {
    const s = (item ?? {}) as Record<string, unknown>;
    const type = String(s.type ?? "");
    if (!SECTION_TYPE_MAP[type]) throw new ValidationError({ json: `Unsupported section type: ${type}` });
    return {
      type,
      data: cleanSectionData(type, (s.data ?? {}) as Record<string, unknown>),
      ...(s.styles ? { styles: cleanSectionStyles(s.styles) } : {}),
    };
  });
  const category = String(obj.category ?? "Imported").trim().slice(0, 60) || "Imported";
  const slug = await uniqueSlug(slugify(name), (s) => prisma.pageTemplate.findUnique({ where: { slug: s } }).then(Boolean));
  const tpl = await prisma.pageTemplate.create({
    data: { slug, name, category, description: String(obj.description ?? "").trim().slice(0, 300) || null, sections: cleanedSections as unknown as Prisma.InputJsonValue, createdById: actor.id },
  });
  await audit({ actor, action: "content.template_import", summary: `Imported template “${name}”`, targetType: "template", targetId: tpl.id });
  return tpl;
}

// ───────── Newsletter subscribers ─────────

export async function subscribeNewsletter(emailRaw: string, nameRaw?: string, source = "footer") {
  const email = String(emailRaw ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ValidationError({ email: "Enter a valid email address" });
  const name = nameRaw ? String(nameRaw).trim().slice(0, 120) : null;
  const sub = await prisma.newsletterSubscriber.upsert({
    where: { email },
    create: { email, name, source: source.slice(0, 40), status: "SUBSCRIBED" },
    update: { status: "SUBSCRIBED", unsubscribedAt: null, ...(name ? { name } : {}) },
  });
  return sub;
}

export async function listNewsletterSubscribers(actor: Actor) {
  assertCan(actor, "content.view");
  return prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
}

export async function deleteBlock(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.publish");
  // Count placements in published content and in unpublished drafts.
  const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "PageSection" WHERE type = 'block' AND (data->>'blockId' = ${id} OR "draftData"->>'blockId' = ${id})`;
  const used = Number(n);
  if (used) throw new AppError(`This block is placed on ${used} page section${used === 1 ? "" : "s"}. Remove it from those pages first.`, 409);
  const b = await prisma.contentBlock.delete({ where: { id } });
  await audit({ actor, action: "content.block_delete", summary: `Deleted reusable block “${b.name}”`, targetType: "block", targetId: id });
}

// ───────── Simple published modules: FAQs, testimonials, partners ─────────

type ModuleKey = "faq" | "testimonial" | "partner";
const MODULES = {
  faq: { label: "FAQ", schema: faqSchema, delegate: () => prisma.faq },
  testimonial: { label: "testimonial", schema: testimonialSchema, delegate: () => prisma.testimonial },
  partner: { label: "partner", schema: partnerSchema, delegate: () => prisma.partner },
} as const;

export async function listModule(actor: Actor, key: ModuleKey) {
  assertCan(actor, "content.view");
  // @ts-expect-error — the three delegates share findMany with these options
  return MODULES[key].delegate().findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }) as Promise<Record<string, unknown>[]>;
}

export async function saveModuleItem(actorIn: Actor, key: ModuleKey, id: string | null, input: unknown, publish: boolean) {
  const actor = assertCan(actorIn, publish ? "content.publish" : "content.edit");
  const m = MODULES[key];
  const v = parse(m.schema, input) as Record<string, unknown>;
  if (key === "testimonial" && publish && !v.consent) throw new ValidationError({ consent: "Only publish testimonials from people who agreed to it" });
  const d = m.delegate() as unknown as { update: (a: object) => Promise<{ id: string }>; create: (a: object) => Promise<{ id: string }>; count: () => Promise<number>; findUnique: (a: object) => Promise<{ status: ContentStatus } | null> };
  let row: { id: string };
  if (id) {
    const before = await d.findUnique({ where: { id } });
    // Editing published content without publish rights is not allowed: it would change the live site.
    if (!publish && before?.status === "PUBLISHED") assertCan(actor, "content.publish");
    row = await d.update({ where: { id }, data: { ...v, ...(publish ? { status: "PUBLISHED" } : {}) } });
  } else row = await d.create({ data: { ...v, status: publish ? "PUBLISHED" : "DRAFT", sortOrder: await d.count() } });
  await audit({ actor, action: `content.${key}_save`, summary: `${publish ? "Published" : "Saved"} ${m.label}`, targetType: key, targetId: row.id });
}

export async function moduleOp(actorIn: Actor, key: ModuleKey, id: string, op: "up" | "down" | "unpublish" | "delete") {
  const actor = assertCan(actorIn, "content.publish");
  const d = MODULES[key].delegate() as unknown as { findMany: (a: object) => Promise<{ id: string }[]>; update: (a: object) => Promise<unknown>; delete: (a: object) => Promise<unknown> };
  if (op === "unpublish") await d.update({ where: { id }, data: { status: "DRAFT" } });
  else if (op === "delete") await d.delete({ where: { id } });
  else {
    const all = await d.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
    const i = all.findIndex((x) => x.id === id);
    const j = op === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    await prisma.$transaction(all.map((x, idx) => (MODULES[key].delegate() as unknown as { update: (a: object) => Prisma.PrismaPromise<unknown> }).update({ where: { id: x.id }, data: { sortOrder: idx } })));
  }
  await audit({ actor, action: `content.${key}_${op}`, summary: `${op === "delete" ? "Deleted" : op === "unpublish" ? "Unpublished" : "Reordered"} ${MODULES[key].label}`, targetType: key, targetId: id });
}

// Public reads
export const publishedFaqs = (category?: string) => prisma.faq.findMany({ where: { status: "PUBLISHED", ...(category ? { category } : {}) }, orderBy: [{ sortOrder: "asc" }] });
export const publishedTestimonials = (take?: number) => prisma.testimonial.findMany({ where: { status: "PUBLISHED", consent: true }, orderBy: [{ sortOrder: "asc" }], take });
export const publishedPartners = () => prisma.partner.findMany({ where: { status: "PUBLISHED" }, orderBy: [{ sortOrder: "asc" }] });
export const galleryMedia = (category?: string, take = 12) => prisma.mediaAsset.findMany({ where: { isPublic: true, mimeType: { startsWith: "image/" }, ...(category ? { category } : {}) }, orderBy: { createdAt: "desc" }, take });
export const getBlock = (id: string) => prisma.contentBlock.findUnique({ where: { id } });

// ───────── Media library ─────────

export const MEDIA_TYPES = [...new Set([...IMAGE_TYPES, ...DOC_TYPES])];
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

/** Re-encodes large images (max 2400px wide, quality 82) and reads their dimensions. Falls back to the original. */
async function optimise(buf: Buffer, mime: string): Promise<{ data: Buffer; width?: number; height?: number }> {
  if (!mime.startsWith("image/")) return { data: buf };
  try {
    const { default: sharp } = await import("sharp");
    const img = sharp(buf, { failOn: "error" }).rotate();
    const meta = await img.metadata();
    const resized = (meta.width ?? 0) > 2400 ? img.resize({ width: 2400, withoutEnlargement: true }) : img;
    const out = mime === "image/png" ? await resized.png({ compressionLevel: 9, palette: true }).toBuffer({ resolveWithObject: true }) : mime === "image/webp" ? await resized.webp({ quality: 82 }).toBuffer({ resolveWithObject: true }) : await resized.jpeg({ quality: 82, mozjpeg: true }).toBuffer({ resolveWithObject: true });
    const best = out.data.length < buf.length ? out.data : buf;
    return { data: best, width: out.info.width, height: out.info.height };
  } catch {
    return { data: buf };
  }
}

export async function uploadMedia(actorIn: Actor, file: { name: string; data: Buffer }, meta: Record<string, unknown>) {
  const actor = assertCan(actorIn, "media.upload");
  const m = parse(mediaMetaSchema, meta);
  const { sniffMime } = await import("../storage");
  const mime = sniffMime(file.data);
  if (!mime || !MEDIA_TYPES.includes(mime)) throw new ValidationError({ file: "Upload a JPG, PNG, WebP or PDF file" });
  if (mime.startsWith("image/") && !m.alt) throw new ValidationError({ alt: "Describe the image for people using screen readers" });
  const o = await optimise(file.data, mime);
  const checksum = createHash("sha256").update(o.data).digest("hex");
  const tags = String(meta.tags ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 15);
  const folderId = meta.folderId ? String(meta.folderId).trim() || null : null;
  const stored = await putFile({ data: o.data, visibility: "public", folder: mime === "application/pdf" ? "docs" : "cms", allowed: MEDIA_TYPES, maxBytes: MAX_MEDIA_BYTES });
  const row = await prisma.mediaAsset.create({
    data: {
      key: stored.key,
      fileName: file.name.slice(0, 200),
      mimeType: stored.mime,
      sizeBytes: stored.size,
      alt: m.alt ?? null,
      caption: m.caption ?? null,
      category: m.category,
      folderId,
      tags,
      checksum,
      width: o.width,
      height: o.height,
      uploadedById: actor.id,
    },
  });
  await audit({ actor, action: "media.upload", summary: `Uploaded ${file.name}`, targetType: "media", targetId: row.id });
  return row;
}

async function assertMediaEditable(actor: Actor, id: string) {
  const row = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!row) throw new NotFoundError("Media item");
  if (!actor.permissions.has("media.manage") && !(actor.permissions.has("media.upload") && row.uploadedById === actor.id)) throw new ForbiddenError();
  return row;
}

export async function updateMediaMeta(actorIn: Actor, id: string, meta: Record<string, unknown>) {
  const actor = requireActor(actorIn);
  await assertMediaEditable(actor, id);
  const m = parse(mediaMetaSchema, meta);
  const tags = meta.tags !== undefined
    ? String(meta.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 15)
    : undefined;
  const folderId = meta.folderId !== undefined ? (String(meta.folderId ?? "").trim() || null) : undefined;
  await prisma.mediaAsset.update({
    where: { id },
    data: { alt: m.alt ?? null, caption: m.caption ?? null, category: m.category, ...(tags !== undefined ? { tags } : {}), ...(folderId !== undefined ? { folderId } : {}) },
  });
  await audit({ actor, action: "media.update", summary: "Updated media details", targetType: "media", targetId: id });
}

export async function listMediaFolders(actor: Actor) {
  assertCan(actor, "content.view");
  return prisma.mediaFolder.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { assets: true } } } });
}

export async function createMediaFolder(actorIn: Actor, nameRaw: string, parentId?: string | null) {
  const actor = assertCan(actorIn, "media.manage");
  const name = String(nameRaw ?? "").trim().slice(0, 80);
  if (name.length < 2) throw new ValidationError({ name: "Enter a folder name" });
  const row = await prisma.mediaFolder.create({ data: { name, parentId: parentId || null } });
  await audit({ actor, action: "media.folder_create", summary: `Created media folder “${name}”`, targetType: "media_folder", targetId: row.id });
  return row;
}

export async function deleteMediaFolder(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "media.manage");
  const row = await prisma.mediaFolder.delete({ where: { id } });
  await audit({ actor, action: "media.folder_delete", summary: `Deleted media folder “${row.name}”`, targetType: "media_folder", targetId: id });
}

export async function mediaStorageStats(actor: Actor) {
  assertCan(actor, "content.view");
  const [agg, images, docs, dupes] = await Promise.all([
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true }, _count: { _all: true } }),
    prisma.mediaAsset.count({ where: { mimeType: { startsWith: "image/" } } }),
    prisma.mediaAsset.count({ where: { mimeType: "application/pdf" } }),
    prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT checksum FROM "MediaAsset" WHERE checksum IS NOT NULL GROUP BY checksum HAVING count(*) > 1) t`,
  ]);
  return { totalFiles: agg._count._all, totalBytes: agg._sum.sizeBytes ?? 0, images, docs, duplicateGroups: Number(dupes[0]?.n ?? 0) };
}

/**
 * Replaces the file behind a media item. Preserves previous version metadata in MediaVersion,
 * updates every reference across sections/blocks/articles/settings, and increments version.
 */
export async function replaceMedia(actorIn: Actor, id: string, file: { data: Buffer }) {
  const actor = requireActor(actorIn);
  const row = await assertMediaEditable(actor, id);
  const { sniffMime } = await import("../storage");
  const mime = sniffMime(file.data);
  if (mime !== row.mimeType) throw new ValidationError({ file: `Upload the same type of file (${row.mimeType.split("/")[1].toUpperCase()})` });
  const o = await optimise(file.data, mime);
  const checksum = createHash("sha256").update(o.data).digest("hex");
  const stored = await putFile({ data: o.data, visibility: "public", folder: mime === "application/pdf" ? "docs" : "cms", allowed: MEDIA_TYPES, maxBytes: MAX_MEDIA_BYTES });
  const [from, to] = [row.key, stored.key];
  await prisma.$transaction([
    prisma.mediaVersion.create({
      data: { assetId: id, version: row.version, key: from, sizeBytes: row.sizeBytes, width: row.width, height: row.height, createdById: actor.id },
    }),
    prisma.mediaAsset.update({ where: { id }, data: { key: to, sizeBytes: stored.size, checksum, version: row.version + 1, width: o.width ?? null, height: o.height ?? null } }),
    prisma.$executeRaw`UPDATE "PageSection" SET data = replace(data::text, ${from}, ${to})::jsonb, "draftData" = CASE WHEN "draftData" IS NULL THEN NULL ELSE replace("draftData"::text, ${from}, ${to})::jsonb END WHERE data::text LIKE ${"%" + from + "%"} OR coalesce("draftData"::text,'') LIKE ${"%" + from + "%"}`,
    prisma.$executeRaw`UPDATE "ContentBlock" SET data = replace(data::text, ${from}, ${to})::jsonb WHERE data::text LIKE ${"%" + from + "%"}`,
    prisma.$executeRaw`UPDATE "WebsiteSetting" SET value = replace(value::text, ${from}, ${to})::jsonb WHERE value::text LIKE ${"%" + from + "%"}`,
    prisma.$executeRaw`UPDATE "Page" SET "ogImageKey" = ${to} WHERE "ogImageKey" = ${from}`,
    prisma.$executeRaw`UPDATE "Story" SET "coverKey" = CASE WHEN "coverKey" = ${from} THEN ${to} ELSE "coverKey" END, "ogImageKey" = CASE WHEN "ogImageKey" = ${from} THEN ${to} ELSE "ogImageKey" END, body = replace(body, ${from}, ${to}), draft = CASE WHEN draft IS NULL THEN NULL ELSE replace(draft::text, ${from}, ${to})::jsonb END`,
    prisma.$executeRaw`UPDATE "NewsArticle" SET "coverKey" = CASE WHEN "coverKey" = ${from} THEN ${to} ELSE "coverKey" END, "ogImageKey" = CASE WHEN "ogImageKey" = ${from} THEN ${to} ELSE "ogImageKey" END, body = replace(body, ${from}, ${to}), draft = CASE WHEN draft IS NULL THEN NULL ELSE replace(draft::text, ${from}, ${to})::jsonb END`,
    prisma.$executeRaw`UPDATE "Policy" SET body = replace(body, ${from}, ${to}) WHERE body LIKE ${"%" + from + "%"}`,
    prisma.$executeRaw`UPDATE "TeamMember" SET "photoKey" = ${to} WHERE "photoKey" = ${from}`,
    prisma.$executeRaw`UPDATE "Testimonial" SET "photoKey" = ${to} WHERE "photoKey" = ${from}`,
    prisma.$executeRaw`UPDATE "Partner" SET "logoKey" = ${to} WHERE "logoKey" = ${from}`,
  ]);
  await deleteFile("public", from);
  await audit({ actor, action: "media.replace", summary: `Replaced the file for ${row.fileName}`, targetType: "media", targetId: id });
}

/** Where a media key is used. Deleting is blocked while anything references it. */
export async function mediaUsage(key: string) {
  const like = `%${key}%`;
  const rows = await prisma.$queryRaw<{ where: string; n: bigint }[]>`
    SELECT 'page sections' AS "where", count(*) AS n FROM "PageSection" WHERE data::text LIKE ${like} OR coalesce("draftData"::text,'') LIKE ${like}
    UNION ALL SELECT 'pages (Open Graph)', count(*) FROM "Page" WHERE "ogImageKey" = ${key} AND "deletedAt" IS NULL
    UNION ALL SELECT 'stories', count(*) FROM "Story" WHERE ("coverKey" = ${key} OR "ogImageKey" = ${key} OR coalesce(draft::text,'') LIKE ${like}) AND "deletedAt" IS NULL
    UNION ALL SELECT 'news', count(*) FROM "NewsArticle" WHERE ("coverKey" = ${key} OR "ogImageKey" = ${key} OR coalesce(draft::text,'') LIKE ${like}) AND "deletedAt" IS NULL
    UNION ALL SELECT 'reusable blocks', count(*) FROM "ContentBlock" WHERE data::text LIKE ${like}
    UNION ALL SELECT 'settings', count(*) FROM "WebsiteSetting" WHERE value::text LIKE ${like}
    UNION ALL SELECT 'team', count(*) FROM "TeamMember" WHERE "photoKey" = ${key}
    UNION ALL SELECT 'testimonials', count(*) FROM "Testimonial" WHERE "photoKey" = ${key}
    UNION ALL SELECT 'partners', count(*) FROM "Partner" WHERE "logoKey" = ${key}
    UNION ALL SELECT 'text (Markdown)', count(*) FROM (
      SELECT body FROM "Story" WHERE "deletedAt" IS NULL UNION ALL SELECT body FROM "NewsArticle" WHERE "deletedAt" IS NULL UNION ALL SELECT body FROM "Policy"
    ) t WHERE body LIKE ${like}`;
  return rows.filter((r) => Number(r.n) > 0).map((r) => ({ where: r.where, count: Number(r.n) }));
}

export async function deleteMedia(actorIn: Actor, id: string) {
  const actor = requireActor(actorIn);
  const row = await assertMediaEditable(actor, id);
  const used = await mediaUsage(row.key);
  if (used.length) throw new AppError(`This file is still used in ${used.map((u) => u.where).join(", ")}. Replace it there first.`, 409);
  await prisma.mediaAsset.delete({ where: { id } });
  await deleteFile("public", row.key);
  await audit({ actor, action: "media.delete", summary: `Deleted ${row.fileName}`, targetType: "media", targetId: id });
}

export async function searchMedia(actor: Actor, f: { q?: string; category?: string; type?: string; page?: number }) {
  assertCan(actor, "content.view");
  const take = 48;
  const where: Prisma.MediaAssetWhereInput = {
    ...(f.category ? { category: f.category } : {}),
    ...(f.type === "image" ? { mimeType: { startsWith: "image/" } } : f.type === "document" ? { mimeType: "application/pdf" } : {}),
    ...(f.q ? { OR: [{ fileName: { contains: f.q, mode: "insensitive" } }, { alt: { contains: f.q, mode: "insensitive" } }, { caption: { contains: f.q, mode: "insensitive" } }] } : {}),
  };
  const page = Math.max(1, f.page ?? 1);
  const [items, total, categories] = await Promise.all([
    prisma.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, include: { uploadedBy: { select: { email: true } } } }),
    prisma.mediaAsset.count({ where }),
    prisma.mediaAsset.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { category: "asc" } }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / take)), categories: categories.map((c) => ({ name: c.category, count: c._count._all })) };
}
