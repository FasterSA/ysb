import { notFound } from "next/navigation";
import { cms, content, env } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea } from "@/components/form";
import { MarkdownEditor } from "@/components/markdown-editor";
import { RevisionList, SeoFields, WorkflowPanel, mediaOptions } from "@/components/cms-ui";
import { deleteArticle, discardArticle, saveArticle } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

const CATS = {
  story: ["Founder interview", "Startup success story", "Entrepreneurial journey", "Lessons from failure", "Campus innovation", "Industry insights", "Article"],
  news: ["News", "Announcements", "Awards", "Events", "Campus Network", "Governance", "Programs", "Learning", "Press release"],
};

export default async function ArticleEditor({ params, searchParams }: { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ saved?: string; restored?: string }> }) {
  const actor = await requireAdmin("content.view");
  const { kind: k, id } = await params;
  const sp = await searchParams;
  const kind = k === "news" ? "news" : "story";
  const row = id === "new" ? null : await cms.articleWorkingCopy(kind, id);
  if (id !== "new" && !row) notFound();
  const media = await mediaOptions();
  const cats = CATS[kind];
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");
  const approvalNeeded = await cms.needsApproval(actor);
  const live = row ? cms.isLive(row) : false;
  const base = kind === "story" ? "stories" : "news";
  const preview = row ? `${env.appUrl}/preview/${encodeURIComponent(content.signPreview(`${kind}:${row.slug}`))}` : undefined;
  const archived = row?.status === "ARCHIVED";
  const label = kind === "story" ? "story" : "news article";
  return (
    <>
      <PageTitle title={row ? row.title : `New ${label}`} description={row ? <span className="font-mono text-xs">/{base}/{row.slug}</span> : "Write it, save it, then preview, submit for review or publish."} />
      {sp.saved && <Alert tone="success" className="mb-4">Saved.</Alert>}
      {sp.restored && <Alert tone="success" className="mb-4">Revision restored. Preview it, then publish when ready.</Alert>}
      {row?.hasPendingChanges && <Alert tone="info" className="mb-4">This {label} is live and has unpublished changes. Visitors still see the published version.</Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="p-6">
          {archived ? (
            <p className="text-sm text-ink-500">This {label} is archived. Restore it as a draft to edit it.</p>
          ) : (
            <ActionForm action={saveArticle} className="space-y-5">
              <input type="hidden" name="kind" value={kind} />
              {row && <input type="hidden" name="id" value={row.id} />}
              <FInput name="title" label="Title" required defaultValue={row?.title} maxLength={200} />
              <FTextarea name="excerpt" label="Summary" required defaultValue={row?.excerpt} rows={2} maxLength={400} hint="One or two sentences shown on cards and in search results when no meta description is set." />
              <div className="grid gap-4 md:grid-cols-3">
                <FSelect name="category" label="Category" options={[...new Set([...(row ? [row.category] : []), ...cats])].map((c) => ({ value: c, label: c }))} defaultValue={row?.category ?? cats[0]} />
                <FInput name="authorName" label="Author" required defaultValue={row?.authorName ?? actor.name} />
                <FSelect name="coverKey" label="Cover image" placeholder="None" options={media.filter((m) => m.isImage).map((m) => ({ value: m.key, label: m.name }))} defaultValue={row?.coverKey ?? ""} />
              </div>
              <MarkdownEditor name="body" label="Body" required rows={18} defaultValue={row?.body} media={media} />
              <FCheckbox name="featured" label="Feature this on listings" defaultChecked={row?.featured} />
              <details className="rounded-lg border border-ink-200">
                <summary className="cursor-pointer px-4 py-3 text-sm font-medium">SEO & sharing</summary>
                <div className="border-t border-ink-100 p-4">
                  <SeoFields row={row} media={media} titleFallback={row?.title} />
                </div>
              </details>
              {canEdit && (
                <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-5">
                  <button name="next" value="" className="h-10 rounded-lg border border-ink-300 px-4 text-sm hover:bg-ink-50">
                    {live ? "Save changes" : "Save draft"}
                  </button>
                  {(!canPublish || approvalNeeded) && (row?.status === "DRAFT" || !row) && (
                    <button name="next" value="submit" className="h-10 rounded-lg border border-brand-600 px-4 text-sm font-medium text-brand-800 hover:bg-brand-50">
                      Save & submit for review
                    </button>
                  )}
                  {canPublish && !approvalNeeded && (
                    <button name="next" value="publish" className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
                      Save & publish
                    </button>
                  )}
                </div>
              )}
            </ActionForm>
          )}
        </Card>
        <div className="space-y-6">
          {row ? (
            <>
              <WorkflowPanel kind={kind} row={row} actor={actor} previewUrl={preview} liveUrl={`${env.appUrl}/${base}/${row.slug}`} pendingChanges={row.hasPendingChanges} />
              {row.hasPendingChanges && canEdit && (
                <ActionButton action={discardArticle} fields={{ kind, id: row.id }} size="md" confirm="Discard the unpublished changes and keep the live version?" confirmLabel="Discard">
                  Discard pending changes
                </ActionButton>
              )}
              <RevisionList kind={kind} id={row.id} actor={actor} />
              {canPublish && (
                <ActionButton action={deleteArticle} fields={{ kind, id: row.id }} variant="danger" size="md" confirm={`Delete this ${label}? It will be removed from the website.`} confirmLabel="Delete">
                  Delete
                </ActionButton>
              )}
            </>
          ) : (
            <Card>
              <CardHeader title="Publishing" description="Save first. Then you can preview, submit for review, schedule or publish." />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
