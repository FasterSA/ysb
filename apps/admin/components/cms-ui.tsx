import { prisma } from "@ysb/db";
import { cms, publicUrl, type Actor } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, StatusBadge, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "./form";
import { restoreRevision, workflow } from "@/app/actions/cms";

/** Media for pickers: images and documents, newest first. */
export async function mediaOptions() {
  const rows = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  return rows.map((m) => ({ key: m.key, url: publicUrl(m.key)!, name: m.alt || m.fileName, isImage: m.mimeType.startsWith("image/") }));
}

type WfRow = { id: string; status: string; publishedAt: Date | null; scheduledAt: Date | null; reviewNote: string | null; updatedAt: Date };

const STEPS = ["DRAFT", "REVIEW", "APPROVED", "PUBLISHED"] as const;
const STEP_LABEL: Record<string, string> = { DRAFT: "Draft", REVIEW: "In review", APPROVED: "Approved", PUBLISHED: "Published" };

/** Publishing workflow controls. Buttons appear only for transitions the signed-in user may perform. */
export async function WorkflowPanel({ kind, row, actor, previewUrl, liveUrl, pendingChanges }: { kind: cms.ContentKind; row: WfRow; actor: Actor; previewUrl?: string; liveUrl?: string; pendingChanges?: boolean }) {
  const can = (p: string) => actor.permissions.has(p);
  const live = cms.isLive(row as never);
  const status = row.status;
  const approvalNeeded = await cms.needsApproval(actor);
  const canGoLive = can("content.publish") && (status === "APPROVED" || !approvalNeeded);
  const f = { kind, id: row.id };
  const stepIndex = status === "SCHEDULED" ? 2 : Math.max(0, STEPS.indexOf(status as (typeof STEPS)[number]));
  const now = new Date(Date.now() + 6 * 3600_000 + 120_000).toISOString().slice(0, 16);

  return (
    <Card>
      <CardHeader
        title="Publishing"
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            {live ? <Badge tone="green">Live on the website</Badge> : <Badge>Not live</Badge>}
            <StatusBadge status={status} />
          </span>
        }
      />
      <div className="space-y-4 p-5 text-sm">
        {status !== "ARCHIVED" && (
          <ol className="flex items-center gap-1 text-xs" aria-label="Workflow">
            {STEPS.map((st, i) => (
              <li key={st} className="flex flex-1 items-center gap-1">
                <span className={`h-1.5 flex-1 rounded-full ${i <= stepIndex && !(st === "PUBLISHED" && status !== "PUBLISHED") ? "bg-brand-600" : "bg-ink-200"}`} />
                <span className={`whitespace-nowrap ${i === stepIndex ? "font-semibold text-ink-900" : "text-ink-500"}`}>{STEP_LABEL[st]}</span>
              </li>
            ))}
          </ol>
        )}
        {live && status !== "PUBLISHED" && status !== "ARCHIVED" && <Alert tone="info">Visitors still see the last published version. {pendingChanges === false ? "" : "Your changes go live when this is published."}</Alert>}
        {status === "SCHEDULED" && row.scheduledAt && <Alert tone="info">Scheduled to go live on {fmtDateTime(row.scheduledAt)} (Bangladesh time).</Alert>}
        {row.reviewNote && status === "DRAFT" && <Alert tone="warning" title="Reviewer notes">{row.reviewNote}</Alert>}
        {row.reviewNote && status === "APPROVED" && <Alert tone="success" title="Approved with a note">{row.reviewNote}</Alert>}
        {approvalNeeded && can("content.publish") && status !== "APPROVED" && status !== "PUBLISHED" && status !== "ARCHIVED" && <p className="text-xs text-ink-500">Approval is required before this can go live (Settings → Publishing).</p>}

        <div className="flex flex-wrap gap-2">
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noopener" className="inline-flex h-8 items-center rounded-lg border border-ink-300 bg-white px-3 text-[13px] hover:bg-ink-50">
              Preview ↗
            </a>
          )}
          {liveUrl && live && (
            <a href={liveUrl} target="_blank" rel="noopener" className="inline-flex h-8 items-center rounded-lg border border-ink-300 bg-white px-3 text-[13px] hover:bg-ink-50">
              View live ↗
            </a>
          )}
          {status === "DRAFT" && can("content.edit") && <ActionButton action={workflow} fields={{ ...f, op: "submit" }}>Submit for review</ActionButton>}
          {(status === "REVIEW" || status === "APPROVED") && can("content.edit") && <ActionButton action={workflow} fields={{ ...f, op: "withdraw" }} variant="ghost">Withdraw</ActionButton>}
          {status === "REVIEW" && can("content.review") && <ActionButton action={workflow} fields={{ ...f, op: "approve" }} variant="primary">Approve</ActionButton>}
          {canGoLive && status !== "PUBLISHED" && status !== "ARCHIVED" && status !== "SCHEDULED" && (
            <ActionButton action={workflow} fields={{ ...f, op: "publish" }} variant="primary" confirm={live ? "Publish these changes? Visitors will see them immediately." : "Publish now? It will be visible on the website immediately."} confirmLabel="Publish">
              Publish now
            </ActionButton>
          )}
          {status === "SCHEDULED" && can("content.publish") && <ActionButton action={workflow} fields={{ ...f, op: "unschedule" }}>Cancel schedule</ActionButton>}
          {live && can("content.publish") && <ActionButton action={workflow} fields={{ ...f, op: "unpublish" }} variant="ghost" confirm="Unpublish? Visitors will no longer see it. It stays here as a draft." confirmLabel="Unpublish">Unpublish</ActionButton>}
          {status !== "ARCHIVED" && can("content.publish") && <ActionButton action={workflow} fields={{ ...f, op: "archive" }} variant="ghost" confirm="Archive and take offline?" confirmLabel="Archive">Archive</ActionButton>}
          {status === "ARCHIVED" && can("content.publish") && <ActionButton action={workflow} fields={{ ...f, op: "restore" }}>Restore as draft</ActionButton>}
        </div>

        {canGoLive && status !== "PUBLISHED" && status !== "ARCHIVED" && status !== "SCHEDULED" && (
          <ActionForm action={workflow} className="flex flex-wrap items-end gap-2 border-t border-ink-100 pt-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="op" value="schedule" />
            <FInput name="scheduledAt" type="datetime-local" label="Schedule for (Bangladesh time)" min={now} required className="min-w-56 flex-1" />
            <Submit size="sm" variant="outline">Schedule</Submit>
          </ActionForm>
        )}

        {(status === "REVIEW" || status === "APPROVED") && can("content.review") && (
          <ActionForm action={workflow} className="space-y-2 border-t border-ink-100 pt-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="op" value="return" />
            <FTextarea name="note" label="Return with notes" rows={2} placeholder="What should the author change?" required />
            <Submit size="sm" variant="outline">Return to author</Submit>
          </ActionForm>
        )}
      </div>
    </Card>
  );
}

/** Revision history with restore. Restores land as pending changes, never straight on the live site. */
export async function RevisionList({ kind, id, actor }: { kind: cms.ContentKind | "policy"; id: string; actor: Actor }) {
  const revs = await cms.listRevisions(actor, kind, id);
  const canRestore = actor.permissions.has(kind === "policy" ? "content.publish" : "content.edit");
  return (
    <Card>
      <CardHeader title="Revision history" description="A snapshot is saved each time this is published, and before any restore." />
      {revs.length ? (
        <ul className="max-h-80 divide-y divide-ink-100 overflow-y-auto text-sm">
          {revs.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
              <div className="min-w-0">
                <p className="font-medium">{r.label}</p>
                <p className="truncate text-xs text-ink-500">
                  {fmtDateTime(r.createdAt)} · {r.createdBy?.profile?.fullName ?? r.createdBy?.email ?? "System (scheduled)"}
                </p>
              </div>
              {canRestore && (
                <ActionButton action={restoreRevision} fields={{ id: r.id }} variant="ghost" confirm={kind === "policy" ? "Restore this version of the policy text?" : "Restore this version? It becomes a pending change you can review and publish."} confirmLabel="Restore">
                  Restore
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-ink-500">No revisions yet. One is saved the first time this is published.</p>
      )}
    </Card>
  );
}

/** SEO & sharing fields shared by page and article forms. */
export function SeoFields({ row, media, titleFallback, social }: { social?: boolean; row?: { seoTitle?: string | null; seoDescription?: string | null; ogTitle?: string | null; ogDescription?: string | null; ogImageKey?: string | null; canonicalUrl?: string | null; noIndex?: boolean } | null; media: { key: string; name: string; isImage?: boolean }[]; titleFallback?: string }) {
  const images = media.filter((m) => m.isImage !== false).map((m) => ({ value: m.key, label: m.name }));
  return (
    <div className="space-y-3">
      <FInput name="seoTitle" label="SEO title" defaultValue={row?.seoTitle ?? ""} maxLength={70} hint={`Shown in search results. Max 70 characters.${titleFallback ? ` Defaults to “${titleFallback}”.` : ""}`} />
      <FTextarea name="seoDescription" label="Meta description" defaultValue={row?.seoDescription ?? ""} maxLength={170} rows={2} hint="One or two sentences for search results. Max 170 characters." />
      {social && <FInput name="ogTitle" label="Social share title" defaultValue={row?.ogTitle ?? ""} maxLength={95} hint="Optional. Used on Facebook, LinkedIn and messaging apps." />}
      {social && <FTextarea name="ogDescription" label="Social share description" defaultValue={row?.ogDescription ?? ""} maxLength={200} rows={2} />}
      <FSelect name="ogImageKey" label="Social share image" placeholder="Website default" options={images} defaultValue={row?.ogImageKey ?? ""} hint="1200 × 630 px works best." />
      <FInput name="canonicalUrl" label="Canonical URL" defaultValue={row?.canonicalUrl ?? ""} placeholder="https://…" hint="Only if this content also lives at another address." />
      <FCheckbox name="noIndex" label="Hide from search engines (noindex)" description="Also leaves it out of the sitemap." defaultChecked={!!row?.noIndex} />
    </div>
  );
}
