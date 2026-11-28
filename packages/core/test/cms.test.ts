import { describe, expect, it } from "vitest";
import { prisma } from "@ysb/db";
import { cms, content, settings } from "../src";
import { makeUser } from "./helpers";

const article = (title: string) => ({ title, excerpt: "A short summary of the article for cards.", body: "The body of the article, long enough to pass validation.", category: "News", authorName: "YSB Desk" });
const slug = () => `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
// A 1×1 PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

describe("CMS publishing workflow", () => {
  it("editor drafts and submits, reviewer approves, publisher publishes; each step is permission-checked", async () => {
    const [editor, reviewer, publisher] = await Promise.all([makeUser({ roles: ["editor"] }), makeUser({ roles: ["reviewer"] }), makeUser({ roles: ["content_manager"] })]);
    const page = await cms.createPageFromTemplate(editor, { title: "Startup Week", slug: slug(), template: "information" });
    expect(await prisma.pageSection.count({ where: { pageId: page.id } })).toBe(4);
    expect(await content.getPublishedPage(page.slug)).toBeNull();

    await expect(cms.transition(editor, "page", page.id, "publish")).rejects.toMatchObject({ status: 403 });
    await expect(cms.transition(reviewer, "page", page.id, "approve")).rejects.toMatchObject({ status: 409 }); // not submitted yet
    await cms.transition(editor, "page", page.id, "submit");
    await expect(cms.transition(editor, "page", page.id, "approve")).rejects.toMatchObject({ status: 403 });
    await expect(cms.transition(reviewer, "page", page.id, "return")).rejects.toMatchObject({ fields: { note: expect.any(String) } });
    await cms.transition(reviewer, "page", page.id, "approve", { note: "Looks good" });
    await expect(cms.transition(reviewer, "page", page.id, "publish")).rejects.toMatchObject({ status: 403 });
    await cms.transition(publisher, "page", page.id, "publish");

    const live = await content.getPublishedPage(page.slug);
    expect(live?.sections.length).toBe(4);
    expect(await prisma.contentRevision.count({ where: { entityType: "page", entityId: page.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { targetId: page.id, action: { in: ["content.submit", "content.approve", "content.publish"] } } })).toBe(3);
  });

  it("requires approval before going live unless the publisher can review", async () => {
    const pub = await makeUser({ roles: ["content_manager"] });
    // A publisher without the review permission (custom role).
    const role = await prisma.role.create({ data: { key: `pub_${Date.now()}`, name: "Publisher only", isStaff: true } });
    const perms = await prisma.permission.findMany({ where: { key: { in: ["admin.access", "content.view", "content.edit", "content.publish"] } } });
    await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    const publisherOnly = await makeUser({ roles: [role.key] });
    const n = await cms.saveArticleFields(publisherOnly, "news", null, article("Needs approval"));
    await expect(cms.transition(publisherOnly, "news", n.id, "publish")).rejects.toMatchObject({ status: 403 });
    await cms.transition(publisherOnly, "news", n.id, "submit");
    await cms.transition(pub, "news", n.id, "approve");
    await cms.transition(publisherOnly, "news", n.id, "publish");
    expect(await content.getNews(n.slug)).not.toBeNull();
  });

  it("edits to a live article stay pending until published, and revisions can be restored", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const editor = await makeUser({ roles: ["editor"] });
    const s = await cms.saveArticleFields(cm, "story", null, article("Original title"));
    await cms.transition(cm, "story", s.id, "publish");
    await cms.saveArticleFields(editor, "story", s.id, article("Edited title"));

    const pub = await content.getStory(s.slug);
    expect(pub?.title).toBe("Original title");
    expect(pub).not.toHaveProperty("draft"); // internal fields never leave public reads
    expect(pub).not.toHaveProperty("reviewNote");
    expect((await cms.articleWorkingCopy("story", s.id))?.title).toBe("Edited title");
    expect((await prisma.story.findUniqueOrThrow({ where: { id: s.id } })).status).toBe("DRAFT");

    await cms.transition(cm, "story", s.id, "publish");
    expect((await content.getStory(s.slug))?.title).toBe("Edited title");

    const first = await prisma.contentRevision.findFirstOrThrow({ where: { entityType: "story", entityId: s.id }, orderBy: { createdAt: "asc" } });
    await cms.restoreRevision(editor, first.id);
    expect((await content.getStory(s.slug))?.title).toBe("Edited title"); // restore is a pending change
    expect((await cms.articleWorkingCopy("story", s.id))?.title).toBe("Original title");
    expect(await prisma.contentRevision.count({ where: { entityId: s.id, label: "Before restore" } })).toBe(1);
  });

  it("publishes scheduled content when its time comes", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const n = await cms.saveArticleFields(cm, "news", null, article("Scheduled"));
    await expect(cms.transition(cm, "news", n.id, "schedule", { scheduledAt: new Date(Date.now() - 1000) })).rejects.toMatchObject({ fields: { scheduledAt: expect.any(String) } });
    await cms.transition(cm, "news", n.id, "schedule", { scheduledAt: new Date(Date.now() + 3600_000) });
    expect(await cms.publishDue(true)).toBe(0);
    expect(await content.getNews(n.slug)).toBeNull();
    await prisma.newsArticle.update({ where: { id: n.id }, data: { scheduledAt: new Date(Date.now() - 1000) } });
    expect(await cms.publishDue(true)).toBeGreaterThanOrEqual(1);
    const live = await content.getNews(n.slug);
    expect(live?.status).toBe("PUBLISHED");
  });

  it("unpublish and archive take content offline; the homepage can't be archived", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const n = await cms.saveArticleFields(cm, "news", null, article("Going away"));
    await cms.transition(cm, "news", n.id, "publish");
    await cms.transition(cm, "news", n.id, "unpublish");
    expect(await content.getNews(n.slug)).toBeNull();
    await cms.transition(cm, "news", n.id, "archive");
    await expect(cms.saveArticleFields(cm, "news", n.id, article("x x x"))).rejects.toMatchObject({ status: 409 });
    const home = await prisma.page.findUniqueOrThrow({ where: { slug: "home" } });
    await expect(cms.transition(cm, "page", home.id, "archive")).rejects.toMatchObject({ status: 409 });
  });

  it("public pages never expose draft section data", async () => {
    const home = await content.getPublishedPage("home");
    expect(home?.sections.every((s) => !("draftData" in s))).toBe(true);
    expect(home).not.toHaveProperty("reviewNote");
  });

  it("duplicates a page as an offline draft", async () => {
    const editor = await makeUser({ roles: ["editor"] });
    const about = await prisma.page.findUniqueOrThrow({ where: { slug: "about" }, include: { _count: { select: { sections: true } } } });
    const copy = await cms.duplicatePage(editor, about.id);
    expect(copy.status).toBe("DRAFT");
    expect(copy.publishedAt).toBeNull();
    expect(await prisma.pageSection.count({ where: { pageId: copy.id } })).toBe(about._count.sections);
  });

  it("only publishers change SEO of a live page; canonical URLs are validated", async () => {
    const [editor, cm] = await Promise.all([makeUser({ roles: ["editor"] }), makeUser({ roles: ["content_manager"] })]);
    const about = await prisma.page.findUniqueOrThrow({ where: { slug: "about" } });
    await expect(cms.updatePageSeo(editor, about.id, { seoTitle: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(cms.updatePageSeo(cm, about.id, { canonicalUrl: "javascript:alert(1)" })).rejects.toMatchObject({ fields: { canonicalUrl: expect.any(String) } });
    await cms.updatePageSeo(cm, about.id, { title: about.title, seoTitle: "About YSB", noIndex: "on" });
    expect((await prisma.page.findUniqueOrThrow({ where: { id: about.id } })).noIndex).toBe(true);
    await cms.updatePageSeo(cm, about.id, { title: about.title });
  });
});

describe("CMS modules, blocks and media", () => {
  it("testimonials need consent to be published; reviewers can't edit", async () => {
    const [cm, reviewer] = await Promise.all([makeUser({ roles: ["content_manager"] }), makeUser({ roles: ["reviewer"] })]);
    await expect(cms.saveModuleItem(cm, "testimonial", null, { quote: "This helped our team a lot.", name: "A Founder" }, true)).rejects.toMatchObject({ fields: { consent: expect.any(String) } });
    await cms.saveModuleItem(cm, "testimonial", null, { quote: "This helped our team a lot.", name: "A Founder", consent: "on" }, true);
    expect((await cms.publishedTestimonials()).some((t) => t.name === "A Founder")).toBe(true);
    await expect(cms.saveModuleItem(reviewer, "faq", null, { question: "Is it free?", answer: "Yes" }, false)).rejects.toMatchObject({ status: 403 });
  });

  it("a reusable block can't be deleted while a page uses it", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const b = await cms.saveBlock(cm, null, { name: "Join banner", type: "cta" });
    const about = await prisma.page.findUniqueOrThrow({ where: { slug: "about" } });
    const sec = await content.addSection(cm, about.id, "block");
    await content.saveSectionDraft(cm, sec.id, { blockId: b.id });
    await expect(cms.deleteBlock(cm, b.id)).rejects.toMatchObject({ status: 409 });
    await content.deleteSection(cm, sec.id);
    await cms.deleteBlock(cm, b.id);
  });

  it("validates uploads, requires alt text, protects files in use and scopes who can delete", async () => {
    const [editor, editor2, mm] = await Promise.all([makeUser({ roles: ["editor"] }), makeUser({ roles: ["editor"] }), makeUser({ roles: ["media_manager"] })]);
    await expect(cms.uploadMedia(editor, { name: "evil.png", data: Buffer.from("MZ not an image") }, {})).rejects.toMatchObject({ fields: { file: expect.any(String) } });
    await expect(cms.uploadMedia(editor, { name: "dot.png", data: PNG }, {})).rejects.toMatchObject({ fields: { alt: expect.any(String) } });
    const m = await cms.uploadMedia(editor, { name: "dot.png", data: PNG }, { alt: "A green dot", category: "Brand" });
    expect(m.width).toBe(1);
    await expect(cms.deleteMedia(editor2, m.id)).rejects.toMatchObject({ status: 403 }); // not theirs
    await cms.saveModuleItem(mm.permissions.has("content.publish") ? mm : (await makeUser({ roles: ["content_manager"] })), "partner", null, { name: "Logo user", logoKey: m.key }, false);
    await expect(cms.deleteMedia(mm, m.id)).rejects.toMatchObject({ status: 409 }); // in use
    await cms.replaceMedia(editor, m.id, { data: PNG });
    const after = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: m.id } });
    expect(after.key).not.toBe(m.key);
    expect(await prisma.partner.count({ where: { logoKey: after.key } })).toBe(1); // references follow the new file
  });

  it("website admins change the website but not platform security; theme values are validated", async () => {
    const wa = await makeUser({ roles: ["website_admin"] });
    await settings.updateSetting(wa, "header", { ctaLabel: "Join now", ctaHref: "/register" });
    await expect(settings.updateSetting(wa, "header", { ctaHref: "javascript:alert(1)" })).rejects.toMatchObject({ fields: { ctaHref: expect.any(String) } });
    await expect(settings.updateSetting(wa, "theme", { brandColor: "red;}body{" })).rejects.toMatchObject({ fields: { brandColor: expect.any(String) } });
    await expect(settings.updateSetting(wa, "security", { requireAdmin2fa: false })).rejects.toMatchObject({ status: 403 });
    await expect(settings.updateSetting(wa, "cms", { requireApproval: false })).rejects.toMatchObject({ status: 403 });
    await settings.updateSetting(wa, "header", { ctaLabel: "Join YSB" });
  });
});
