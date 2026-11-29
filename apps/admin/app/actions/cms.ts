"use server";
import { redirect } from "next/navigation";
import { AppError, cms, content, themes } from "@ysb/core";
import { act, formObj, run, type ActionState } from "@/lib/action";
import { requireAdmin } from "@/lib/session";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const A = () => requireAdmin();
const kindOf = (v: string): cms.ContentKind => (v === "news" ? "news" : v === "story" ? "story" : "page");
const editorPath = (kind: cms.ContentKind, id: string) => (kind === "page" ? `/content/pages/${id}` : `/content/stories/${kind}/${id}`);

/** `datetime-local` values are entered in Bangladesh time. */
function dhaka(v: string) {
  return v ? new Date(/[+-]\d\d:\d\d$|Z$/.test(v) ? v : `${v}:00+06:00`) : null;
}

const DONE: Record<string, string> = {
  submit: "Submitted for review. Reviewers can see it in the review queue.",
  withdraw: "Withdrawn from review.",
  approve: "Approved. A publisher can now publish or schedule it.",
  return: "Returned to the author with your notes.",
  publish: "Published — the website now shows this content.",
  schedule: "Scheduled. It will go live automatically at the chosen time.",
  unschedule: "Schedule cancelled.",
  unpublish: "Unpublished. Visitors can no longer see it.",
  archive: "Archived and taken offline.",
  restore: "Restored from the archive as a draft.",
};

export async function workflow(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = kindOf(s(fd, "kind"));
  const id = s(fd, "id");
  const op = s(fd, "op") as cms.Transition;
  if (!(op in DONE)) return { ok: false, message: "Unknown action" };
  return act(() => cms.transition(a, kind, id, op, { note: s(fd, "note"), scheduledAt: dhaka(s(fd, "scheduledAt")) }), { success: DONE[op], revalidate: [editorPath(kind, id), "/content", "/content/review", "/content/stories"] });
}

export async function createPage(_: ActionState, fd: FormData) {
  const a = await A();
  let id = "";
  const r = await run(fd, async (i) => {
    id = (await cms.createPageFromTemplate(a, i)).id;
  });
  if (r?.ok) redirect(`/content/pages/${id}`);
  return r;
}

export async function duplicatePage(_: ActionState, fd: FormData) {
  const a = await A();
  let id = "";
  const r = await act(async () => {
    id = (await cms.duplicatePage(a, s(fd, "id"))).id;
  });
  if (r?.ok) redirect(`/content/pages/${id}`);
  return r;
}

export async function pageSettings(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => cms.updatePageSeo(a, s(fd, "id"), i), { success: "Page settings saved", revalidate: [`/content/pages/${s(fd, "id")}`, "/content"] });
}

export async function deletePage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deletePage(a, s(fd, "id")), { redirectTo: "/content" });
}

export async function restoreRevision(_: ActionState, fd: FormData) {
  const a = await A();
  let path = "/content";
  const r = await act(async () => {
    const rev = await cms.restoreRevision(a, s(fd, "id"));
    path = rev.entityType === "policy" ? "/content/policies" : editorPath(kindOf(rev.entityType), rev.entityId);
  });
  if (r?.ok) redirect(`${path}?restored=1`);
  return r;
}

// ───────── Articles ─────────

export async function saveArticle(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = s(fd, "kind") === "news" ? "news" : "story";
  const existing = s(fd, "id");
  const next = s(fd, "next"); // "", "submit" or "publish"
  let id = existing;
  const r = await run(fd, async (i) => {
    id = (await cms.saveArticleFields(a, kind, existing || null, i)).id;
    if (next === "submit") await cms.transition(a, kind, id, "submit");
    if (next === "publish") await cms.transition(a, kind, id, "publish");
  }, { revalidate: ["/content/stories", "/content/review"] });
  if (r?.ok && !existing) redirect(`/content/stories/${kind}/${id}?saved=1`);
  return r?.ok ? { ok: true, message: next === "publish" ? DONE.publish : next === "submit" ? DONE.submit : "Saved. Use Preview to check it." } : r;
}

export async function discardArticle(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = s(fd, "kind") === "news" ? "news" : "story";
  return act(() => cms.discardArticleChanges(a, kind, s(fd, "id")), { success: "Pending changes discarded", revalidate: [`/content/stories/${kind}/${s(fd, "id")}`] });
}

export async function deleteArticle(_: ActionState, fd: FormData) {
  const a = await A();
  const kind = s(fd, "kind") === "news" ? "news" : "story";
  return act(() => cms.deleteArticle(a, kind, s(fd, "id")), { redirectTo: `/content/stories?kind=${kind}` });
}

// ───────── Reusable blocks ─────────

export async function createBlock(_: ActionState, fd: FormData) {
  const a = await A();
  let id = "";
  const r = await run(fd, async (i) => {
    id = (await cms.saveBlock(a, null, { name: String(i.name ?? ""), category: String(i.category ?? "General"), description: String(i.description ?? ""), type: String(i.type ?? "") })).id;
  });
  if (r?.ok) redirect(`/content/blocks?edit=${id}`);
  return r;
}

export async function saveBlock(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(s(fd, "data"));
    } catch {
      throw new AppError("Invalid block data");
    }
    await cms.saveBlock(a, s(fd, "id"), { name: s(fd, "name"), category: s(fd, "category") || "General", description: s(fd, "description"), data });
  }, { success: "Block saved — every page using it now shows the change.", revalidate: ["/content/blocks"] });
}

export async function duplicateBlock(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.duplicateBlock(a, s(fd, "id")), { success: "Block duplicated", revalidate: ["/content/blocks"] });
}

export async function deleteBlock(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deleteBlock(a, s(fd, "id")), { success: "Block deleted", revalidate: ["/content/blocks"] });
}

// ───────── Page templates ─────────

export async function savePageAsTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      cms.savePageAsTemplate(a, s(fd, "pageId"), {
        name: s(fd, "name"),
        category: s(fd, "category") || "General",
        description: s(fd, "description"),
        isDefault: fd.get("isDefault") === "on",
      }),
    { success: "Saved as reusable page template", revalidate: ["/content/templates", "/content"] },
  );
}

export async function updateTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      cms.updateTemplate(a, s(fd, "id"), {
        name: s(fd, "name"),
        category: s(fd, "category"),
        description: s(fd, "description"),
        isDefault: fd.get("isDefault") === "on",
      }),
    { success: "Template updated", revalidate: ["/content/templates", "/content"] },
  );
}

export async function duplicateTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.duplicateTemplate(a, s(fd, "id")), { success: "Template duplicated", revalidate: ["/content/templates"] });
}

export async function deleteTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deleteTemplate(a, s(fd, "id")), { success: "Template deleted", revalidate: ["/content/templates", "/content"] });
}

export async function importTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.importTemplate(a, s(fd, "json")), { success: "Template imported", revalidate: ["/content/templates", "/content"] });
}

// ───────── Visual Page Builder helpers ─────────

export async function reorderSections(pageId: string, orderedIds: string[]) {
  const a = await A();
  return act(() => content.reorderSections(a, pageId, orderedIds), { success: "Order saved", revalidate: [`/content/pages/${pageId}`] });
}

export async function duplicateSection(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.duplicateSection(a, s(fd, "id")), { success: "Section duplicated", revalidate: [`/content/pages/${s(fd, "pageId")}`] });
}

export async function saveSectionAsBlock(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => content.saveSectionAsBlock(a, s(fd, "id"), s(fd, "name") || "Saved block", s(fd, "category") || "General"), {
    success: "Saved to Reusable blocks library",
    revalidate: ["/content/blocks", `/content/pages/${s(fd, "pageId")}`],
  });
}

// ───────── Design System & Theme Builder ─────────

export async function saveTheme(_: ActionState, fd: FormData) {
  const a = await A();
  const id = s(fd, "id") || null;
  const tokens: Record<string, unknown> = {
    primaryColor: s(fd, "primaryColor") || undefined,
    secondaryColor: s(fd, "secondaryColor") || undefined,
    accentColor: s(fd, "accentColor") || undefined,
    backgroundColor: s(fd, "backgroundColor") || undefined,
    surfaceColor: s(fd, "surfaceColor") || undefined,
    textColor: s(fd, "textColor") || undefined,
    headingFont: s(fd, "headingFont") || undefined,
    bodyFont: s(fd, "bodyFont") || undefined,
    borderRadius: s(fd, "borderRadius") || undefined,
    containerWidth: s(fd, "containerWidth") || undefined,
    shadowStyle: s(fd, "shadowStyle") || undefined,
    spacingScale: s(fd, "spacingScale") || undefined,
  };
  return act(
    () =>
      themes.saveTheme(a, id, {
        name: s(fd, "name"),
        description: s(fd, "description"),
        scope: s(fd, "scope") || "public",
        mode: s(fd, "mode") || "light",
        preset: s(fd, "preset") || undefined,
        tokens,
        customCss: fd.has("customCss") ? s(fd, "customCss") : undefined,
      }),
    { success: id ? "Theme saved" : "Theme created", revalidate: ["/website/themes"] },
  );
}

export async function activateTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.activateTheme(a, s(fd, "id")), { success: "Theme activated", revalidate: ["/website/themes"] });
}

export async function deactivateTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.deactivateTheme(a, s(fd, "id")), { success: "Theme deactivated (reverted to default)", revalidate: ["/website/themes"] });
}

export async function duplicateTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.duplicateTheme(a, s(fd, "id")), { success: "Theme duplicated", revalidate: ["/website/themes"] });
}

export async function scheduleTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.scheduleTheme(a, s(fd, "id"), dhaka(s(fd, "scheduledAt"))), { success: "Theme schedule updated", revalidate: ["/website/themes"] });
}

export async function rollbackTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.rollbackTheme(a, s(fd, "revisionId")), { success: "Theme rolled back", revalidate: ["/website/themes"] });
}

export async function deleteTheme(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => themes.deleteTheme(a, s(fd, "id")), { success: "Theme deleted", revalidate: ["/website/themes"] });
}

// ───────── FAQs, testimonials, partners ─────────

const MODULE_PATH = { faq: "/content/faqs", testimonial: "/content/testimonials", partner: "/content/partners" } as const;
type ModuleKey = keyof typeof MODULE_PATH;
const modOf = (v: string): ModuleKey => (v === "testimonial" ? "testimonial" : v === "partner" ? "partner" : "faq");

export async function saveModuleItem(_: ActionState, fd: FormData) {
  const a = await A();
  const key = modOf(s(fd, "module"));
  const publish = s(fd, "publish") === "1";
  return run(fd, (i) => cms.saveModuleItem(a, key, s(fd, "id") || null, i, publish), { success: publish ? "Published" : "Saved as draft", revalidate: [MODULE_PATH[key]] });
}

export async function moduleOp(_: ActionState, fd: FormData) {
  const a = await A();
  const key = modOf(s(fd, "module"));
  const op = s(fd, "op") as "up" | "down" | "unpublish" | "delete";
  return act(() => cms.moduleOp(a, key, s(fd, "id"), op), { success: "Updated", revalidate: [MODULE_PATH[key]] });
}

// ───────── Media ─────────

export async function uploadMedia(_: ActionState, fd: FormData) {
  const a = await A();
  const f = fd.get("file");
  const meta = formObj(fd);
  return act(async () => {
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose a file", 422, "validation_error", { file: "Choose a file" });
    await cms.uploadMedia(a, { name: f.name, data: Buffer.from(await f.arrayBuffer()) }, meta);
  }, { success: "Uploaded", revalidate: ["/media"], values: { alt: meta.alt, caption: meta.caption, category: meta.category } });
}

export async function updateMedia(_: ActionState, fd: FormData) {
  const a = await A();
  return run(fd, (i) => cms.updateMediaMeta(a, s(fd, "id"), i), { success: "Details saved", revalidate: ["/media"] });
}

export async function replaceMedia(_: ActionState, fd: FormData) {
  const a = await A();
  const f = fd.get("file");
  return act(async () => {
    if (!(f instanceof File) || f.size === 0) throw new AppError("Choose a file", 422, "validation_error", { file: "Choose a file" });
    await cms.replaceMedia(a, s(fd, "id"), { data: Buffer.from(await f.arrayBuffer()) });
  }, { success: "File replaced everywhere it was used", revalidate: ["/media"] });
}

export async function deleteMedia(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deleteMedia(a, s(fd, "id")), { success: "Deleted", revalidate: ["/media"] });
}

