import { prisma } from "@ysb/db";
import { content, env, publicUrl, SECTION_TYPES, SECTION_TYPE_MAP } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { SectionEditor } from "@/components/section-editor";
import { addSection, deletePage, pageMeta, pageStatus, saveSection, sectionOp } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export default async function PageEditor({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin("content.view");
  const { id } = await params;
  const p = await content.adminGetPage(actor, id);
  const media = (await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 200 })).map((m) => ({ key: m.key, name: m.alt || m.fileName, url: publicUrl(m.key)! }));
  const preview = `${env.appUrl}/preview/${encodeURIComponent(content.signPreview(p.slug))}`;
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");
  return (
    <>
      <PageTitle title={p.title} description={<><StatusBadge status={p.status} /> · /{p.slug}</>} actions={
        <>
          <a href={preview} target="_blank" className="inline-flex h-10 items-center rounded-lg border border-ink-300 bg-white px-4 text-sm hover:bg-ink-50">Preview drafts ↗</a>
          {canPublish && (p.status !== "PUBLISHED" ? <ActionButton action={pageStatus} fields={{ id, status: "PUBLISHED" }} variant="primary" size="md">Publish page</ActionButton> : <ActionButton action={pageStatus} fields={{ id, status: "DRAFT" }} size="md" confirm="Unpublish this page? Visitors will get a not-found page.">Unpublish page</ActionButton>)}
          {canPublish && !p.isSystem && <ActionButton action={deletePage} fields={{ id }} variant="danger" size="md" confirm="Delete this page?" confirmLabel="Delete">Delete</ActionButton>}
        </>
      } />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {p.sections.map((s, i) => {
            const def = SECTION_TYPE_MAP[s.type];
            const draft = s.draftData != null;
            return (
              <details key={s.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white" open={i === 0}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-xs text-ink-400 tabular-nums">{i + 1}</span>
                  <span className="font-medium">{def?.label ?? s.type}</span>
                  <span className="text-sm text-ink-500">{String((s.data as Record<string, unknown>)?.title ?? (s.data as Record<string, unknown>)?.mission ?? "").slice(0, 60)}</span>
                  {!s.visible && <Badge>Hidden</Badge>}
                  {draft && <Badge tone="amber">Unpublished changes</Badge>}
                  {s.status === "DRAFT" && <Badge tone="amber">Draft</Badge>}
                </summary>
                <div className="border-t border-ink-100 p-5">
                  <div className="mb-4 flex flex-wrap gap-1">
                    {canEdit && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "up" }} variant="ghost">↑ Move up</ActionButton>}
                    {canEdit && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "down" }} variant="ghost">↓ Move down</ActionButton>}
                    {canPublish && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: s.visible ? "hide" : "show" }} variant="ghost">{s.visible ? "Hide" : "Show"}</ActionButton>}
                    {canPublish && draft && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "publish" }} variant="ghost">Publish draft</ActionButton>}
                    {canEdit && draft && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "discard" }} variant="ghost">Discard draft</ActionButton>}
                    {canPublish && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "delete" }} variant="ghost" confirm="Delete this section?" confirmLabel="Delete">Delete</ActionButton>}
                  </div>
                  {def && canEdit ? <SectionEditor action={saveSection} sectionId={s.id} pageId={id} fields={def.fields} initial={(s.draftData ?? s.data) as Record<string, unknown>} media={media} /> : <p className="text-sm text-ink-500">{def?.description}</p>}
                  {def && <p className="mt-3 text-xs text-ink-500">{def.description}</p>}
                </div>
              </details>
            );
          })}
          {canEdit && (
            <Card>
              <ActionForm action={addSection} className="flex flex-wrap items-end gap-2 p-4">
                <input type="hidden" name="pageId" value={id} />
                <FSelect name="type" label="Add a section" options={SECTION_TYPES.map((t) => ({ value: t.type, label: `${t.label} — ${t.description}` }))} className="min-w-80 flex-1" />
                <Submit size="md" variant="outline">Add section</Submit>
              </ActionForm>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader title="Page settings & SEO" />
          <ActionForm action={pageMeta} className="space-y-3 p-5">
            <input type="hidden" name="id" value={id} />
            <FInput name="title" label="Title" defaultValue={p.title} />
            <FInput name="seoTitle" label="SEO title" defaultValue={p.seoTitle ?? ""} hint="Max 70 characters" />
            <FInput name="seoDescription" label="SEO description" defaultValue={p.seoDescription ?? ""} hint="Max 170 characters" />
            <FSelect name="ogImageKey" label="Open Graph image" placeholder="Default" options={media.map((m) => ({ value: m.key, label: m.name }))} defaultValue={p.ogImageKey ?? ""} />
            {canEdit && <Submit size="sm">Save settings</Submit>}
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
