import { describe, expect, it } from "vitest";
import { prisma } from "@ysb/db";
import { cms, content, themes } from "../src";
import { makeUser } from "./helpers";

describe("Phase 1 — Website CMS, Themes, Templates & Visual Page Builder", () => {
  it("theme builder validates colors, blocks unsafe CSS, supports activation, scheduling and rollback", async () => {
    const [wa, sa] = await Promise.all([makeUser({ roles: ["website_admin"] }), makeUser({ roles: ["super_admin"] })]);

    await expect(themes.saveTheme(wa, null, { name: "Bad Color", tokens: { primaryColor: "red;}" } })).rejects.toMatchObject({ fields: { primaryColor: expect.any(String) } });
    await expect(themes.saveTheme(sa, null, { name: "Evil CSS", customCss: "@import url('https://evil.example/x.css');" })).rejects.toMatchObject({ fields: { customCss: expect.any(String) } });
    await expect(themes.saveTheme(wa, null, { name: "No Perm CSS", customCss: ".hero { opacity: 0.9; }" })).rejects.toMatchObject({ fields: { customCss: expect.any(String) } });

    const th = await themes.saveTheme(sa, null, { name: "Summit 2027", preset: "ysb-midnight", scope: "public", customCss: ".hero-title { letter-spacing: -0.02em; }" });
    expect(th.mode).toBe("dark");
    expect(themes.themeToCss(th)).toContain("--color-brand-600:#148766");

    await themes.activateTheme(wa, th.id);
    expect((await themes.getActiveTheme("public"))?.id).toBe(th.id);

    await themes.saveTheme(sa, th.id, { name: "Summit 2027 v2", mode: "light", tokens: { primaryColor: "#047857" } });
    const revs = await themes.listThemeRevisions(wa, th.id);
    expect(revs.length).toBeGreaterThanOrEqual(2);
    await themes.rollbackTheme(wa, revs[0].id);
    const rolled = await prisma.theme.findUniqueOrThrow({ where: { id: th.id } });
    expect(rolled.name).toBe("Summit 2027");

    await themes.deactivateTheme(wa, th.id);
    expect(await themes.getActiveTheme("public")).toBeNull();
  });

  it("visual page builder supports section styles, drag-drop reorder, duplicate, save-as-block, and snapshots before delete", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const slug = `vb-${Date.now().toString(36)}`;
    const page = await cms.createPageFromTemplate(cm, { title: "Builder Test", slug, template: "blank" });
    const s1 = await content.addSection(cm, page.id, "columns");
    const s2 = await content.addSection(cm, page.id, "cards");
    await content.saveSectionDraft(cm, s1.id, { title: "Two Columns", columns: "2", items: [{ title: "A", body: "Alpha" }] }, { surface: "mist", paddingY: "lg", textAlign: "center", hideMobile: true });

    const preview = await content.getPreviewPage(slug);
    const ps1 = preview?.sections.find((s) => s.id === s1.id);
    expect((ps1?.styles as Record<string, unknown>)?.paddingY).toBe("lg");
    expect((ps1?.styles as Record<string, unknown>)?.hideMobile).toBe(true);

    await content.reorderSections(cm, page.id, [s2.id, s1.id]);
    const ordered = await prisma.pageSection.findMany({ where: { pageId: page.id }, orderBy: { sortOrder: "asc" } });
    expect(ordered[0].id).toBe(s2.id);

    const dup = await content.duplicateSection(cm, s1.id);
    expect(dup.type).toBe("columns");

    const blk = await content.saveSectionAsBlock(cm, s1.id, "Reusable Columns", "Layouts");
    expect(blk.category).toBe("Layouts");

    const revBefore = await prisma.contentRevision.count({ where: { entityType: "page", entityId: page.id } });
    await content.deleteSection(cm, dup.id);
    const revAfter = await prisma.contentRevision.count({ where: { entityType: "page", entityId: page.id } });
    expect(revAfter).toBe(revBefore + 1);
  });

  it("templates can be saved from pages, duplicated, imported with validation, and used to create pages", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const home = await prisma.page.findUniqueOrThrow({ where: { slug: "home" } });
    const tpl = await cms.savePageAsTemplate(cm, home.id, { name: "Homepage Clone Template", category: "Landing" });
    const copy = await cms.duplicateTemplate(cm, tpl.id);
    expect(copy.name).toContain("(copy)");

    await expect(cms.importTemplate(cm, JSON.stringify({ name: "Bad", sections: [{ type: "evilScript", data: {} }] }))).rejects.toMatchObject({ fields: { json: expect.any(String) } });
    const imported = await cms.importTemplate(cm, JSON.stringify({ name: "Imported Campaign", category: "Campaign", sections: [{ type: "pageHeader", data: { title: "Hi" } }, { type: "newsletter", data: { title: "Join" } }] }));
    const createdPage = await cms.createPageFromTemplate(cm, { title: "Campaign 2027", slug: `camp-${Date.now().toString(36)}`, template: imported.slug, visibility: "MEMBERS" });
    expect(createdPage.visibility).toBe("MEMBERS");
    expect(await prisma.pageSection.count({ where: { pageId: createdPage.id } })).toBe(2);
  });

  it("newsletter subscription validates email and persists subscribers", async () => {
    await expect(cms.subscribeNewsletter("not-an-email")).rejects.toMatchObject({ fields: { email: expect.any(String) } });
    const sub = await cms.subscribeNewsletter("founder@example.com", "Nusrat", "footer");
    expect(sub.status).toBe("SUBSCRIBED");
    const cm = await makeUser({ roles: ["content_manager"] });
    const list = await cms.listNewsletterSubscribers(cm);
    expect(list.some((x) => x.email === "founder@example.com")).toBe(true);
  });
});
