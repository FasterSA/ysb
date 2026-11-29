import { prisma } from "@ysb/db";
import { BLOCKABLE_TYPES, cms, content, env, SECTION_TYPES, SECTION_TYPE_MAP } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { SectionEditor } from "@/components/section-editor";
import { RevisionList, SeoFields, WorkflowPanel, mediaOptions } from "@/components/cms-ui";
import { DevicePreviewButton, DragDropSectionList } from "@/components/page-builder-client";
import { addSection, saveSection, sectionOp } from "@/app/actions/admin";
import { deletePage, duplicatePage, duplicateSection, pageSettings, savePageAsTemplate, saveSectionAsBlock } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";
import { pagePath } from "@/lib/refs";

export default async function PageEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ restored?: string }> }) {
  const actor = await requireAdmin("content.view");
  const { id } = await params;
  const sp = await searchParams;
  const p = await content.adminGetPage(actor, id);
  const [media, blocks, approvalNeeded] = await Promise.all([
    mediaOptions(),
    prisma.contentBlock.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
    cms.needsApproval(actor),
  ]);
  const preview = `${env.appUrl}/preview/${encodeURIComponent(content.signPreview(p.slug))}`;
  const live = cms.isLive(p);
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");
  const canPublishSections = canPublish && (!approvalNeeded || p.status === "APPROVED");
  const canChangeLive = live ? canPublish : canEdit;
  const pending = p.sections.some((s) => s.draftData != null || s.draftStyles != null || s.status !== "PUBLISHED");

  const sectionItems = p.sections.map((s, i) => {
    const def = SECTION_TYPE_MAP[s.type];
    const draft = s.draftData != null || s.draftStyles != null;
    return {
      id: s.id,
      node: (
        <details className="rounded-[var(--radius-card)] border border-ink-200 bg-white" open={i === 0}>
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
            {canChangeLive && <span className="cursor-grab text-ink-400 select-none" title="Drag to reorder">⋮⋮</span>}
            <span className="text-xs text-ink-400 tabular-nums">{i + 1}</span>
            <span className="font-medium">{def?.label ?? s.type}</span>
            <span className="text-sm text-ink-500">{String((s.data as Record<string, unknown>)?.title ?? (s.data as Record<string, unknown>)?.mission ?? "").slice(0, 60)}</span>
            {!s.visible && <Badge>Hidden</Badge>}
            {draft && s.status === "PUBLISHED" && <Badge tone="amber">Unpublished changes</Badge>}
            {s.status !== "PUBLISHED" && <Badge tone="amber">New, not published</Badge>}
          </summary>
          <div className="border-t border-ink-100 p-5">
            <div className="mb-4 flex flex-wrap gap-1">
              {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "up" }} variant="ghost">↑ Up</ActionButton>}
              {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "down" }} variant="ghost">↓ Down</ActionButton>}
              {canEdit && <ActionButton action={duplicateSection} fields={{ id: s.id, pageId: id }} variant="ghost">Duplicate</ActionButton>}
              {canPublish && BLOCKABLE_TYPES.includes(s.type) && (
                <ActionButton
                  action={saveSectionAsBlock}
                  fields={{ id: s.id, pageId: id, name: `${p.title} — ${def?.label ?? s.type}` }}
                  variant="ghost"
                >
                  Save as block
                </ActionButton>
              )}
              {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: s.visible ? "hide" : "show" }} variant="ghost">{s.visible ? "Hide" : "Show"}</ActionButton>}
              {canPublishSections && draft && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "publish" }} variant="ghost">Publish section</ActionButton>}
              {canEdit && draft && s.status === "PUBLISHED" && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "discard" }} variant="ghost">Discard changes</ActionButton>}
              {canChangeLive && <ActionButton action={sectionOp} fields={{ id: s.id, pageId: id, op: "delete" }} variant="ghost" confirm="Delete this section? A revision snapshot will be saved first." confirmLabel="Delete">Delete</ActionButton>}
            </div>
            {def && canEdit ? (
              <SectionEditor
                action={saveSection}
                sectionId={s.id}
                pageId={id}
                fields={def.fields}
                initial={(s.draftData ?? s.data) as Record<string, unknown>}
                initialStyles={((s.draftStyles ?? s.styles) as Record<string, unknown>) ?? {}}
                enableStyles
                media={media}
                blocks={blocks}
                canPublish={canPublishSections}
              />
            ) : (
              <p className="text-sm text-ink-500">{def?.description}</p>
            )}
            {def && <p className="mt-3 text-xs text-ink-500">{def.description}</p>}
          </div>
        </details>
      ),
    };
  });

  return (
    <>
      <PageTitle
        title={p.title}
        description={<span className="font-mono text-xs">{pagePath(p.slug)}</span>}
        actions={<DevicePreviewButton previewUrl={preview} title={p.title} />}
      />
      {sp.restored && <Alert tone="success" className="mb-4">Revision restored as pending changes. Preview it, then publish when ready.</Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <DragDropSectionList pageId={id} canReorder={canChangeLive} items={sectionItems} />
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
            <CardHeader title="Page settings, access & SEO" description={live && !canPublish ? "This page is live, so only publishers can change these." : undefined} />
            <ActionForm action={pageSettings} className="space-y-3 p-5">
              <input type="hidden" name="id" value={id} />
              <FInput name="title" label="Page name" defaultValue={p.title} />
              {!p.isSystem && <FInput name="slug" label="Address" defaultValue={p.slug} hint={`Lowercase letters, numbers and dashes. Published at ${pagePath(p.slug).replace(p.slug, "…")}`} />}
              <FSelect
                name="visibility"
                label="Page access"
                defaultValue={p.visibility}
                options={[
                  { value: "PUBLIC", label: "Public — anyone can view" },
                  { value: "MEMBERS", label: "Members only — login required" },
                  { value: "PRIVATE", label: "Staff only — internal" },
                ]}
              />
              <SeoFields row={p} media={media} titleFallback={p.title} social />
              {canChangeLive && <Submit size="sm">Save settings</Submit>}
            </ActionForm>
          </Card>
          {canEdit && (
            <Card>
              <CardHeader title="Save as reusable template" description="Turn this page's sections into a template for future pages." />
              <ActionForm action={savePageAsTemplate} className="space-y-3 p-5" onSuccessReset>
                <input type="hidden" name="pageId" value={id} />
                <FInput name="name" label="Template name" defaultValue={`${p.title} template`} required />
                <FInput name="category" label="Category" defaultValue="Custom" />
                <Submit size="sm" variant="outline">Save template</Submit>
              </ActionForm>
            </Card>
          )}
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
