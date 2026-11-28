"use server";
import { redirect } from "next/navigation";
import { AppError, cms } from "@ysb/core";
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
    id = (await cms.saveBlock(a, null, { name: String(i.name ?? ""), type: String(i.type ?? "") })).id;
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
    await cms.saveBlock(a, s(fd, "id"), { name: s(fd, "name"), data });
  }, { success: "Block saved — every page using it now shows the change.", revalidate: ["/content/blocks"] });
}

export async function deleteBlock(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deleteBlock(a, s(fd, "id")), { success: "Block deleted", revalidate: ["/content/blocks"] });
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

