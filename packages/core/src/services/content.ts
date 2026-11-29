import { prisma, Prisma, type ContentStatus, type TeamGroup } from "@ysb/db";
import { createHmac, timingSafeEqual } from "node:crypto";
import { audit } from "../audit";
import { BLOCKABLE_TYPES, cleanSectionData, cleanSectionStyles, SECTION_TYPE_MAP } from "../cms-types";
import { env } from "../env";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { notify } from "../notify";
import { assertCan, type Actor } from "../rbac";
import { slugify, uniqueSlug } from "../util";
import { announcementSchema, navItemSchema, parse, policySchema, teamSchema } from "../validation";
import * as cms from "./cms";
import { LIVE } from "./cms";

/** Internal workflow fields never leave the server through public reads (pages, API, sitemap). */
const ARTICLE_PRIVATE = { draft: true, reviewNote: true, authorId: true } as const;

// ───────── Public reads ─────────

export async function getPublishedPage(slug: string) {
  await cms.publishDue();
  const page = await prisma.page.findFirst({
    where: { slug, ...LIVE },
    omit: { reviewNote: true },
    include: { sections: { where: { visible: true, status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, omit: { draftData: true, draftStyles: true } } },
  });
  return page;
}

/** Draft preview: sections use draftData and draftStyles when present. Requires a signed preview token. */
export async function getPreviewPage(slug: string) {
  const page = await prisma.page.findFirst({ where: { slug, deletedAt: null }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!page) return null;
  return {
    ...page,
    sections: page.sections
      .filter((s) => s.visible)
      .map((s) => ({
        ...s,
        data: (s.draftData ?? s.data) as Prisma.JsonValue,
        styles: (s.draftStyles ?? s.styles) as Prisma.JsonValue,
      })),
  };
}

export function signPreview(slug: string, ttlSec = 1800) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${slug}.${exp}`;
  const sig = createHmac("sha256", env.encryptionKey).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyPreview(token: string): string | null {
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  const payload = Buffer.from(p, "base64url").toString();
  const expected = createHmac("sha256", env.encryptionKey).update(payload).digest("base64url");
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  const i = payload.lastIndexOf(".");
  if (Number(payload.slice(i + 1)) < Date.now() / 1000) return null;
  return payload.slice(0, i);
}

/** Visible top-level links of a menu, each with its visible child links (dropdown entries). */
export async function getMenu(key: string) {
  const m = await prisma.navigationMenu.findUnique({
    where: { key },
    include: { items: { where: { visible: true, parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { where: { visible: true }, orderBy: { sortOrder: "asc" } } } } },
  });
  return m?.items ?? [];
}

export async function getActiveAnnouncement() {
  const now = new Date();
  return prisma.announcement.findFirst({
    where: { status: "PUBLISHED", OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { createdAt: "desc" },
  });
}

export const getTeam = (group: TeamGroup) => prisma.teamMember.findMany({ where: { group, visible: true }, orderBy: { sortOrder: "asc" } });
export const getPolicy = (slug: string) => prisma.policy.findFirst({ where: { slug, status: "PUBLISHED" } });
export const listPolicies = () => prisma.policy.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { slug: true, title: true, summary: true } });
export const listProgrammes = (take?: number) => prisma.programme.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, take });

export async function listStories(opts: { take?: number; skip?: number; category?: string } = {}) {
  await cms.publishDue();
  return prisma.story.findMany({
    omit: ARTICLE_PRIVATE,
    where: { ...LIVE, ...(opts.category ? { category: opts.category } : {}) },
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
    take: opts.take,
    skip: opts.skip,
  });
}
export const getStory = async (slug: string) => (await cms.publishDue(), prisma.story.findFirst({ where: { slug, ...LIVE }, omit: ARTICLE_PRIVATE }));
export async function listNews(opts: { take?: number; category?: string } = {}) {
  await cms.publishDue();
  return prisma.newsArticle.findMany({
    omit: ARTICLE_PRIVATE,
    where: { ...LIVE, ...(opts.category ? { category: opts.category } : {}) },
    orderBy: { publishedAt: "desc" },
    take: opts.take,
  });
}
export const getNews = async (slug: string) => (await cms.publishDue(), prisma.newsArticle.findFirst({ where: { slug, ...LIVE }, omit: ARTICLE_PRIVATE }));

/** Preview of an article's working copy (pending edits merged). Requires a signed token. */
export async function getArticlePreview(kind: "news" | "story", slug: string) {
  const a = kind === "news" ? await prisma.newsArticle.findFirst({ where: { slug, deletedAt: null } }) : await prisma.story.findFirst({ where: { slug, deletedAt: null } });
  return a ? { ...a, ...((a.draft as object) ?? {}) } : null;
}

// ───────── Admin: pages & sections ─────────

export async function adminListPages(actor: Actor) {
  assertCan(actor, "content.view");
  return prisma.page.findMany({ where: { deletedAt: null }, orderBy: [{ isSystem: "desc" }, { title: "asc" }], include: { _count: { select: { sections: true } } } });
}

export async function adminGetPage(actor: Actor, id: string) {
  assertCan(actor, "content.view");
  const p = await prisma.page.findFirst({ where: { id, deletedAt: null }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!p) throw new NotFoundError("Page");
  return p;
}

export async function createPage(actor: Actor, input: unknown) {
  return cms.createPageFromTemplate(actor, (input ?? {}) as Record<string, unknown>);
}

export async function updatePageMeta(actor: Actor, id: string, input: Record<string, unknown>) {
  return cms.updatePageSeo(actor, id, input);
}

/** Kept for the REST API and older callers: maps statuses onto workflow transitions. */
export async function setPageStatus(actor: Actor, id: string, status: ContentStatus) {
  if (status === "PUBLISHED") return cms.transition(actor, "page", id, "publish");
  if (status === "ARCHIVED") return cms.transition(actor, "page", id, "archive");
  return cms.transition(actor, "page", id, "unpublish");
}

export async function deletePage(actor: Actor, id: string) {
  return cms.deletePage(actor, id);
}

export async function addSection(actor: Actor, pageId: string, type: string) {
  assertCan(actor, "content.edit");
  if (!SECTION_TYPE_MAP[type]) throw new AppError("Unknown section type");
  const max = await prisma.pageSection.aggregate({ where: { pageId }, _max: { sortOrder: true } });
  const key = `${type}-${Date.now().toString(36)}`;
  const data = cleanSectionData(type, { title: SECTION_TYPE_MAP[type].label }) as Prisma.InputJsonValue;
  const s = await prisma.pageSection.create({ data: { pageId, key, type, data, draftData: data, status: "DRAFT", sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await cms.markEdited("page", pageId);
  await audit({ actor, action: "content.section_add", summary: `Added ${SECTION_TYPE_MAP[type].label} section`, targetType: "page", targetId: pageId });
  return s;
}

/** Save edits as a draft. Use publishSection to make them live. */
export async function saveSectionDraft(actor: Actor, sectionId: string, raw: Record<string, unknown>, rawStyles?: Record<string, unknown>) {
  assertCan(actor, "content.edit");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  const data = cleanSectionData(s.type, raw) as Prisma.InputJsonValue;
  const styles = rawStyles !== undefined ? (cleanSectionStyles(rawStyles) as Prisma.InputJsonValue) : undefined;
  await prisma.pageSection.update({
    where: { id: sectionId },
    data: { draftData: data, ...(styles !== undefined ? { draftStyles: styles } : {}) },
  });
  await cms.markEdited("page", s.pageId);
  await audit({ actor, action: "content.section_draft", summary: `Saved draft of section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function publishSection(actor: Actor, sectionId: string) {
  assertCan(actor, "content.publish");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId }, include: { page: true } });
  if (s.page.status !== "APPROVED" && (await cms.needsApproval(actor))) throw new AppError("This page needs a reviewer's approval before changes go live. Submit it for review.", 403);
  await prisma.pageSection.update({
    where: { id: sectionId },
    data: {
      data: (s.draftData ?? s.data) as Prisma.InputJsonValue,
      draftData: Prisma.DbNull,
      ...(s.draftStyles !== null ? { styles: s.draftStyles as Prisma.InputJsonValue, draftStyles: Prisma.DbNull } : {}),
      status: "PUBLISHED",
    },
  });
  // A live page with no other pending section edits has nothing left to publish.
  const pending = await prisma.pageSection.count({
    where: { pageId: s.pageId, OR: [{ draftData: { not: Prisma.DbNull } }, { draftStyles: { not: Prisma.DbNull } }, { status: { not: "PUBLISHED" } }] },
  });
  if (!pending && cms.isLive(s.page) && s.page.status !== "PUBLISHED") await prisma.page.update({ where: { id: s.pageId }, data: { status: "PUBLISHED", scheduledAt: null } });
  await audit({ actor, action: "content.section_publish", summary: `Published section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function discardSectionDraft(actor: Actor, sectionId: string) {
  assertCan(actor, "content.edit");
  const s = await prisma.pageSection.update({ where: { id: sectionId }, data: { draftData: Prisma.DbNull, draftStyles: Prisma.DbNull }, include: { page: true } });
  const pending = await prisma.pageSection.count({
    where: { pageId: s.pageId, OR: [{ draftData: { not: Prisma.DbNull } }, { draftStyles: { not: Prisma.DbNull } }, { status: { not: "PUBLISHED" } }] },
  });
  if (!pending && cms.isLive(s.page) && s.page.status === "DRAFT") await prisma.page.update({ where: { id: s.pageId }, data: { status: "PUBLISHED" } });
}

export async function reorderSections(actor: Actor, pageId: string, orderedIds: string[]) {
  await cms.assertCanChangeLive(actor, "page", pageId);
  const existing = await prisma.pageSection.findMany({ where: { pageId }, select: { id: true } });
  const valid = new Set(existing.map((x) => x.id));
  const cleanIds = orderedIds.filter((id) => valid.has(id));
  for (const x of existing) if (!cleanIds.includes(x.id)) cleanIds.push(x.id);
  await prisma.$transaction(cleanIds.map((id, idx) => prisma.pageSection.update({ where: { id }, data: { sortOrder: idx } })));
  await audit({ actor, action: "content.section_reorder", summary: `Reordered ${cleanIds.length} sections`, targetType: "page", targetId: pageId });
}

export async function duplicateSection(actor: Actor, sectionId: string) {
  assertCan(actor, "content.edit");
  const src = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  const max = await prisma.pageSection.aggregate({ where: { pageId: src.pageId }, _max: { sortOrder: true } });
  const d = (src.draftData ?? src.data) as Prisma.InputJsonValue;
  const st = (src.draftStyles ?? src.styles) as Prisma.InputJsonValue | null;
  const copy = await prisma.pageSection.create({
    data: {
      pageId: src.pageId,
      key: `${src.type}-${Date.now().toString(36)}`,
      type: src.type,
      data: d,
      draftData: d,
      ...(st ? { styles: st, draftStyles: st } : {}),
      status: "DRAFT",
      visible: src.visible,
      sortOrder: (max._max.sortOrder ?? 0) + 1,
    },
  });
  await cms.markEdited("page", src.pageId);
  await audit({ actor, action: "content.section_duplicate", summary: `Duplicated section “${src.key}”`, targetType: "page", targetId: src.pageId });
  return copy;
}

export async function saveSectionAsBlock(actor: Actor, sectionId: string, name: string, category = "General") {
  assertCan(actor, "content.publish");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  if (!BLOCKABLE_TYPES.includes(s.type)) throw new AppError("This section type cannot be saved as a reusable block", 400);
  const block = await cms.saveBlock(actor, null, { name, category, type: s.type, data: (s.draftData ?? s.data) as Record<string, unknown> });
  return block;
}

export async function setSectionVisibility(actor: Actor, sectionId: string, visible: boolean) {
  const cur = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  await cms.assertCanChangeLive(actor, "page", cur.pageId);
  const s = await prisma.pageSection.update({ where: { id: sectionId }, data: { visible } });
  await audit({ actor, action: "content.section_visibility", summary: `${visible ? "Showed" : "Hid"} section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function moveSection(actor: Actor, sectionId: string, dir: "up" | "down") {
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  await cms.assertCanChangeLive(actor, "page", s.pageId);
  const all = await prisma.pageSection.findMany({ where: { pageId: s.pageId }, orderBy: { sortOrder: "asc" } });
  const i = all.findIndex((x) => x.id === sectionId);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await prisma.$transaction(all.map((x, idx) => prisma.pageSection.update({ where: { id: x.id }, data: { sortOrder: idx } })));
  await audit({ actor, action: "content.section_reorder", summary: `Moved section “${s.key}” ${dir}`, targetType: "page", targetId: s.pageId });
}

export async function deleteSection(actor: Actor, sectionId: string) {
  const cur = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  await cms.assertCanChangeLive(actor, "page", cur.pageId);
  // Snapshot before deletion so a deleted section can be restored from revision history.
  await cms.recordRevision("page", cur.pageId, `Before deleting ${cur.key}`, actor);
  const s = await prisma.pageSection.delete({ where: { id: sectionId } });
  await audit({ actor, action: "content.section_delete", summary: `Deleted section “${s.key}”`, targetType: "page", targetId: s.pageId });
}

// ───────── Admin: navigation ─────────

export async function adminMenus(actor: Actor) {
  assertCan(actor, "content.view");
  return prisma.navigationMenu.findMany({ orderBy: { key: "asc" }, include: { items: { orderBy: { sortOrder: "asc" } } } });
}

export async function saveNavItem(actor: Actor, menuId: string, itemId: string | null, input: unknown) {
  assertCan(actor, "content.edit");
  const { parentId: rawParent, ...v } = parse(navItemSchema, input);
  const parentId = rawParent || null;
  if (parentId) {
    // One level only: the parent must be a top-level link in the same menu, and an item with children can't move under another.
    const parent = await prisma.navigationItem.findUnique({ where: { id: parentId } });
    if (!parent || parent.menuId !== menuId || parent.parentId || parent.id === itemId) throw new ValidationError({ parentId: "Choose a top-level link from this menu" });
    if (itemId && (await prisma.navigationItem.count({ where: { parentId: itemId } }))) throw new ValidationError({ parentId: "This link has its own dropdown links, so it must stay at the top level" });
  }
  if (itemId) {
    const before = await prisma.navigationItem.findUniqueOrThrow({ where: { id: itemId } });
    const moved = before.parentId !== parentId;
    const max = moved ? await prisma.navigationItem.aggregate({ where: { menuId, parentId }, _max: { sortOrder: true } }) : null;
    await prisma.navigationItem.update({ where: { id: itemId }, data: { ...v, parentId, ...(moved ? { sortOrder: (max?._max.sortOrder ?? -1) + 1 } : {}) } });
  } else {
    const max = await prisma.navigationItem.aggregate({ where: { menuId, parentId }, _max: { sortOrder: true } });
    await prisma.navigationItem.create({ data: { ...v, parentId, menuId, sortOrder: (max._max.sortOrder ?? -1) + 1 } });
  }
  await audit({ actor, action: "content.nav_update", summary: `${itemId ? "Edited" : "Added"} navigation link “${v.label}”`, targetType: "menu", targetId: menuId });
}

export async function deleteNavItem(actor: Actor, itemId: string) {
  assertCan(actor, "content.edit");
  const it = await prisma.navigationItem.delete({ where: { id: itemId } });
  await audit({ actor, action: "content.nav_delete", summary: `Removed navigation link “${it.label}”`, targetType: "menu", targetId: it.menuId });
}

export async function moveNavItem(actor: Actor, itemId: string, dir: "up" | "down") {
  assertCan(actor, "content.edit");
  const it = await prisma.navigationItem.findUniqueOrThrow({ where: { id: itemId } });
  const all = await prisma.navigationItem.findMany({ where: { menuId: it.menuId, parentId: it.parentId }, orderBy: { sortOrder: "asc" } });
  const i = all.findIndex((x) => x.id === itemId);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await prisma.$transaction(all.map((x, idx) => prisma.navigationItem.update({ where: { id: x.id }, data: { sortOrder: idx } })));
}

// ───────── Admin: team, policies, announcements, programmes ─────────

export async function saveTeamMember(actor: Actor, id: string | null, input: unknown) {
  assertCan(actor, "content.edit");
  const v = parse(teamSchema, input);
  const row = id ? await prisma.teamMember.update({ where: { id }, data: v }) : await prisma.teamMember.create({ data: { ...v, sortOrder: await prisma.teamMember.count({ where: { group: v.group } }) } });
  await audit({ actor, action: "content.team_save", summary: `${id ? "Updated" : "Added"} ${v.group.toLowerCase()} member ${v.name}`, targetType: "team", targetId: row.id });
}
export async function deleteTeamMember(actor: Actor, id: string) {
  assertCan(actor, "content.edit");
  const r = await prisma.teamMember.delete({ where: { id } });
  await audit({ actor, action: "content.team_delete", summary: `Removed team member ${r.name}`, targetType: "team", targetId: id });
}

export async function savePolicy(actor: Actor, id: string, input: unknown, publish: boolean) {
  assertCan(actor, publish ? "content.publish" : "content.edit");
  const v = parse(policySchema, input);
  const before = await prisma.policy.findUniqueOrThrow({ where: { id } });
  // Editing the text of a published policy changes the live site, so it needs publish rights.
  if (!publish && before.status === "PUBLISHED") assertCan(actor, "content.publish");
  const p = await prisma.policy.update({ where: { id }, data: { ...v, ...(publish ? { status: "PUBLISHED", effectiveAt: new Date() } : {}) } });
  if (publish) await cms.recordRevision("policy", id, `Published v${v.version}`, actor);
  await audit({ actor, action: publish ? "content.policy_publish" : "content.policy_save", summary: `${publish ? "Published" : "Saved draft of"} ${p.title} v${v.version}`, targetType: "policy", targetId: id });
}

export async function saveAnnouncement(actor: Actor, id: string | null, input: unknown, publish: boolean) {
  assertCan(actor, publish ? "content.publish" : "content.edit");
  const v = parse(announcementSchema, input);
  const data = { message: v.message, linkLabel: v.linkLabel ?? null, linkHref: v.linkHref ?? null, tone: v.tone, notifyMembers: v.notifyMembers, status: (publish ? "PUBLISHED" : "DRAFT") as ContentStatus };
  const a = id ? await prisma.announcement.update({ where: { id }, data }) : await prisma.announcement.create({ data });
  if (publish && v.notifyMembers) {
    assertCan(actor, "notifications.send");
    const users = await prisma.user.findMany({ where: { status: "ACTIVE", deletedAt: null }, select: { id: true } });
    for (const u of users) await notify(u.id, "announcement", "Announcement from YSB", v.message, v.linkHref);
  }
  await audit({ actor, action: publish ? "content.announcement_publish" : "content.announcement_save", summary: `${publish ? "Published" : "Saved"} announcement`, targetType: "announcement", targetId: a.id });
}
export async function unpublishAnnouncement(actor: Actor, id: string) {
  assertCan(actor, "content.publish");
  await prisma.announcement.update({ where: { id }, data: { status: "ARCHIVED" } });
  await audit({ actor, action: "content.unpublish", summary: "Archived announcement", targetType: "announcement", targetId: id });
}

export async function saveProgramme(actor: Actor, id: string | null, input: { title: string; summary: string; body?: string; ctaLabel?: string; ctaHref?: string; status?: ContentStatus }) {
  assertCan(actor, "content.edit");
  if (!input.title || input.title.length < 3 || !input.summary || input.summary.length < 10) throw new AppError("Title and summary are required", 422, "validation_error", { title: "Required", summary: "At least 10 characters" });
  const data = { title: input.title.slice(0, 160), summary: input.summary.slice(0, 500), body: input.body || null, ctaLabel: input.ctaLabel || null, ctaHref: input.ctaHref || null, status: input.status ?? "PUBLISHED" };
  const p = id ? await prisma.programme.update({ where: { id }, data }) : await prisma.programme.create({ data: { ...data, slug: await uniqueSlug(slugify(input.title), (s) => prisma.programme.findUnique({ where: { slug: s } }).then(Boolean)), sortOrder: await prisma.programme.count() } });
  await audit({ actor, action: "content.programme_save", summary: `Saved programme “${p.title}”`, targetType: "programme", targetId: p.id });
}

// ───────── Admin: stories & news (draft → published workflow) ─────────

type ArticleKind = "story" | "news";

export async function saveArticle(actor: Actor, kind: ArticleKind, id: string | null, input: unknown) {
  return cms.saveArticleFields(actor, kind, id, (input ?? {}) as Record<string, unknown>) as Promise<{ id: string; slug: string }>;
}

/** Kept for the REST API and older callers: maps statuses onto workflow transitions. */
export async function setArticleStatus(actor: Actor, kind: ArticleKind, id: string, status: ContentStatus) {
  if (status === "PUBLISHED") return cms.transition(actor, kind, id, "publish");
  if (status === "ARCHIVED") return cms.transition(actor, kind, id, "archive");
  return cms.transition(actor, kind, id, "unpublish");
}

export async function deleteArticle(actor: Actor, kind: ArticleKind, id: string) {
  return cms.deleteArticle(actor, kind, id);
}
