import { prisma, Prisma, type ContentStatus, type TeamGroup } from "@ysb/db";
import { createHmac, timingSafeEqual } from "node:crypto";
import { audit } from "../audit";
import { cleanSectionData, SECTION_TYPE_MAP } from "../cms-types";
import { env } from "../env";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { notify } from "../notify";
import { assertCan, type Actor } from "../rbac";
import { slugify, uniqueSlug } from "../util";
import { announcementSchema, articleSchema, navItemSchema, pageSchema, parse, policySchema, teamSchema } from "../validation";

// ───────── Public reads ─────────

export async function getPublishedPage(slug: string) {
  const page = await prisma.page.findFirst({
    where: { slug, status: "PUBLISHED", deletedAt: null },
    include: { sections: { where: { visible: true, status: "PUBLISHED" }, orderBy: { sortOrder: "asc" } } },
  });
  return page;
}

/** Draft preview: sections use draftData when present. Requires a signed preview token. */
export async function getPreviewPage(slug: string) {
  const page = await prisma.page.findFirst({ where: { slug, deletedAt: null }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!page) return null;
  return { ...page, sections: page.sections.filter((s) => s.visible).map((s) => ({ ...s, data: (s.draftData ?? s.data) as Prisma.JsonValue })) };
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

export function listStories(opts: { take?: number; skip?: number; category?: string } = {}) {
  return prisma.story.findMany({
    where: { status: "PUBLISHED", deletedAt: null, ...(opts.category ? { category: opts.category } : {}) },
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
    take: opts.take,
    skip: opts.skip,
  });
}
export const getStory = (slug: string) => prisma.story.findFirst({ where: { slug, status: "PUBLISHED", deletedAt: null } });
export function listNews(opts: { take?: number; category?: string } = {}) {
  return prisma.newsArticle.findMany({
    where: { status: "PUBLISHED", deletedAt: null, ...(opts.category ? { category: opts.category } : {}) },
    orderBy: { publishedAt: "desc" },
    take: opts.take,
  });
}
export const getNews = (slug: string) => prisma.newsArticle.findFirst({ where: { slug, status: "PUBLISHED", deletedAt: null } });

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
  assertCan(actor, "content.edit");
  const v = parse(pageSchema, input);
  if (await prisma.page.findUnique({ where: { slug: v.slug } })) throw new AppError("A page with this address already exists", 422, "validation_error", { slug: "Already in use" });
  const page = await prisma.page.create({
    data: { ...v, status: "DRAFT", sections: { create: [{ key: "header", type: "pageHeader", data: { title: v.title, body: "" }, sortOrder: 0 }] } },
  });
  await audit({ actor, action: "content.page_create", summary: `Created page “${v.title}”`, targetType: "page", targetId: page.id });
  return page;
}

export async function updatePageMeta(actor: Actor, id: string, input: { title?: string; seoTitle?: string; seoDescription?: string; ogImageKey?: string }) {
  assertCan(actor, "content.edit");
  const page = await prisma.page.update({
    where: { id },
    data: { title: input.title?.slice(0, 160), seoTitle: input.seoTitle?.slice(0, 70) || null, seoDescription: input.seoDescription?.slice(0, 170) || null, ogImageKey: input.ogImageKey || null },
  });
  await audit({ actor, action: "content.page_update", summary: `Updated page settings for “${page.title}”`, targetType: "page", targetId: id });
}

export async function setPageStatus(actor: Actor, id: string, status: ContentStatus) {
  assertCan(actor, "content.publish");
  const page = await prisma.page.update({ where: { id }, data: { status, publishedAt: status === "PUBLISHED" ? new Date() : undefined } });
  await audit({ actor, action: status === "PUBLISHED" ? "content.publish" : "content.unpublish", summary: `${status === "PUBLISHED" ? "Published" : "Unpublished"} page “${page.title}”`, targetType: "page", targetId: id });
}

export async function deletePage(actor: Actor, id: string) {
  assertCan(actor, "content.publish");
  const page = await prisma.page.findUniqueOrThrow({ where: { id } });
  if (page.isSystem) throw new AppError("System pages can be unpublished but not deleted");
  await prisma.page.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED", slug: `${page.slug}--deleted-${Date.now()}` } });
  await audit({ actor, action: "content.page_delete", summary: `Deleted page “${page.title}”`, targetType: "page", targetId: id });
}

export async function addSection(actor: Actor, pageId: string, type: string) {
  assertCan(actor, "content.edit");
  if (!SECTION_TYPE_MAP[type]) throw new AppError("Unknown section type");
  const max = await prisma.pageSection.aggregate({ where: { pageId }, _max: { sortOrder: true } });
  const key = `${type}-${Date.now().toString(36)}`;
  const data = cleanSectionData(type, { title: SECTION_TYPE_MAP[type].label }) as Prisma.InputJsonValue;
  const s = await prisma.pageSection.create({ data: { pageId, key, type, data, draftData: data, status: "DRAFT", sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await audit({ actor, action: "content.section_add", summary: `Added ${SECTION_TYPE_MAP[type].label} section`, targetType: "page", targetId: pageId });
  return s;
}

/** Save edits as a draft. Use publishSection to make them live. */
export async function saveSectionDraft(actor: Actor, sectionId: string, raw: Record<string, unknown>) {
  assertCan(actor, "content.edit");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  const data = cleanSectionData(s.type, raw) as Prisma.InputJsonValue;
  await prisma.pageSection.update({ where: { id: sectionId }, data: { draftData: data } });
  await audit({ actor, action: "content.section_draft", summary: `Saved draft of section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function publishSection(actor: Actor, sectionId: string) {
  assertCan(actor, "content.publish");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  await prisma.pageSection.update({
    where: { id: sectionId },
    data: { data: (s.draftData ?? s.data) as Prisma.InputJsonValue, draftData: Prisma.DbNull, status: "PUBLISHED" },
  });
  await audit({ actor, action: "content.section_publish", summary: `Published section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function discardSectionDraft(actor: Actor, sectionId: string) {
  assertCan(actor, "content.edit");
  await prisma.pageSection.update({ where: { id: sectionId }, data: { draftData: Prisma.DbNull } });
}

export async function setSectionVisibility(actor: Actor, sectionId: string, visible: boolean) {
  assertCan(actor, "content.publish");
  const s = await prisma.pageSection.update({ where: { id: sectionId }, data: { visible } });
  await audit({ actor, action: "content.section_visibility", summary: `${visible ? "Showed" : "Hid"} section “${s.key}”`, targetType: "section", targetId: sectionId });
}

export async function moveSection(actor: Actor, sectionId: string, dir: "up" | "down") {
  assertCan(actor, "content.edit");
  const s = await prisma.pageSection.findUniqueOrThrow({ where: { id: sectionId } });
  const all = await prisma.pageSection.findMany({ where: { pageId: s.pageId }, orderBy: { sortOrder: "asc" } });
  const i = all.findIndex((x) => x.id === sectionId);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await prisma.$transaction(all.map((x, idx) => prisma.pageSection.update({ where: { id: x.id }, data: { sortOrder: idx } })));
  await audit({ actor, action: "content.section_reorder", summary: `Moved section “${s.key}” ${dir}`, targetType: "page", targetId: s.pageId });
}

export async function deleteSection(actor: Actor, sectionId: string) {
  assertCan(actor, "content.publish");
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
  const p = await prisma.policy.update({ where: { id }, data: { ...v, ...(publish ? { status: "PUBLISHED", effectiveAt: new Date() } : {}) } });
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
  assertCan(actor, "content.edit");
  const v = parse(articleSchema, input);
  const model = kind === "story" ? prisma.story : prisma.newsArticle;
  const exists = (s: string) => (kind === "story" ? prisma.story.findUnique({ where: { slug: s } }) : prisma.newsArticle.findUnique({ where: { slug: s } })).then(Boolean);
  const data = { title: v.title, excerpt: v.excerpt, body: v.body, category: v.category, authorName: v.authorName, featured: v.featured, coverKey: v.coverKey ?? null };
  // @ts-expect-error — both delegates share the fields used here
  const row = id ? await model.update({ where: { id }, data }) : await model.create({ data: { ...data, slug: await uniqueSlug(slugify(v.title), exists), status: "DRAFT", authorId: actor.id } });
  await audit({ actor, action: `content.${kind}_save`, summary: `${id ? "Updated" : "Created"} ${kind} “${v.title}”`, targetType: kind, targetId: row.id });
  return row as { id: string; slug: string };
}

export async function setArticleStatus(actor: Actor, kind: ArticleKind, id: string, status: ContentStatus) {
  assertCan(actor, "content.publish");
  const data = { status, ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}) };
  const row = kind === "story" ? await prisma.story.update({ where: { id }, data }) : await prisma.newsArticle.update({ where: { id }, data });
  await audit({ actor, action: status === "PUBLISHED" ? "content.publish" : "content.unpublish", summary: `${status === "PUBLISHED" ? "Published" : status === "ARCHIVED" ? "Archived" : "Unpublished"} ${kind} “${row.title}”`, targetType: kind, targetId: id });
}

export async function deleteArticle(actor: Actor, kind: ArticleKind, id: string) {
  assertCan(actor, "content.publish");
  const data = { deletedAt: new Date(), status: "ARCHIVED" as ContentStatus };
  const row = kind === "story" ? await prisma.story.update({ where: { id }, data }) : await prisma.newsArticle.update({ where: { id }, data });
  await audit({ actor, action: "content.delete", summary: `Deleted ${kind} “${row.title}”`, targetType: kind, targetId: id });
}
