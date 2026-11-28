import { prisma } from "@ysb/db";
import { cms, content, env, SECTION_TYPES, SECTION_TYPE_MAP } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { SectionEditor } from "@/components/section-editor";
import { RevisionList, SeoFields, WorkflowPanel, mediaOptions } from "@/components/cms-ui";
import { addSection, saveSection, sectionOp } from "@/app/actions/admin";
import { deletePage, duplicatePage, pageSettings } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";
import { pagePath } from "@/lib/refs";

export default async function PageEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ restored?: string }> }) {
  const actor = await requireAdmin("content.view");
  const { id } = await params;
  const sp = await searchParams;
  const p = await content.adminGetPage(actor, id);
  const [media, blocks, approvalNeeded] = await Promise.all([mediaOptions(), prisma.contentBlock.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }), cms.needsApproval(actor)]);
  const preview = `${env.appUrl}/preview/${encodeURIComponent(content.signPreview(p.slug))}`;
  const live = cms.isLive(p);
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");
  const canPublishSections = canPublish && (!approvalNeeded || p.status === "APPROVED");
  const canChangeLive = live ? canPublish : canEdit;
  const pending = p.sections.some((s) => s.draftData != null || s.status !== "PUBLISHED");
  return (
    <>
      <PageTitle title={p.title} description={<span className="font-mono text-xs">{pagePath(p.slug)}</span>} />
      {sp.restored && <Alert tone="success" className="mb-4">Revision restored as pending changes. Preview it, then publish when ready.</Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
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
                  {draft && s.status === "PUBLISHED" && <Badge tone="amber">Unpublished changes</Badge>}
                  {s.status !== "PUBLISHED" && <Badge tone="amber">New, not published</Badge>}
                </summary>
                <div className="border-t border-ink-100 p-5">
                  <div className="mb-4 flex flex-wrap gap-1">
                    {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "up" }} variant="ghost">↑ Move up</ActionButton>}
                    {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "down" }} variant="ghost">↓ Move down</ActionButton>}
                    {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: s.visible ? "hide" : "show" }} variant="ghost">{s.visible ? "Hide" : "Show"}</ActionButton>}
                    {canPublishSections && draft && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "publish" }} variant="ghost">Publish this section</ActionButton>}
                    {canEdit && draft && s.status === "PUBLISHED" && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "discard" }} variant="ghost">Discard changes</ActionButton>}
                    {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "delete" }} variant="ghost" confirm="Delete this section?" confirmLabel="Delete">Delete</ActionButton>}
                  </div>
                  {def && canEdit ? <SectionEditor action={saveSection} sectionId={s.id} pageId={id} fields={def.fields} initial={(s.draftData ?? s.data) as Record<string, unknown>} media={media} blocks={blocks} canPublish={canPublishSections} /> : <p className="text-sm text-ink-500">{def?.description}</p>}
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
          {!canPublishSections && canEdit && <p className="text-xs text-ink-500">Your edits are saved as drafts. Submit the page for review when you're done; a publisher makes them live.</p>}
        </div>
        <div className="space-y-6">
          <WorkflowPanel kind="page" row={p} actor={actor} previewUrl={preview} liveUrl={env.appUrl + pagePath(p.slug)} pendingChanges={pending} />
          <Card className="h-fit">
            <CardHeader title="Page settings & SEO" description={live && !canPublish ? "This page is live, so only publishers can change these." : undefined} />
            <ActionForm action={pageSettings} className="space-y-3 p-5">
              <input type="hidden" name="id" value={id} />
              <FInput name="title" label="Page name" defaultValue={p.title} />
              {!p.isSystem && <FInput name="slug" label="Address" defaultValue={p.slug} hint={`Lowercase letters, numbers and dashes. Published at ${pagePath(p.slug).replace(p.slug, "…")}`} />}
              <SeoFields row={p} media={media} titleFallback={p.title} social />
              {canChangeLive && <Submit size="sm">Save settings</Submit>}
            </ActionForm>
          </Card>
          <RevisionList kind="page" id={p.id} actor={actor} />
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <ActionButton action={duplicatePage} fields={{ id }} size="md">Duplicate page</ActionButton>
              {canPublish && !p.isSystem && <ActionButton action={deletePage} fields={{ id }} variant="danger" size="md" confirm="Delete this page? This can't be undone from the Admin Panel." confirmLabel="Delete">Delete page</ActionButton>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
