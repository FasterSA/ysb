import { prisma } from "@ysb/db";
import { env } from "@ysb/core";
import { Alert, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionForm, FInput } from "@/components/form";
import { MarkdownEditor } from "@/components/markdown-editor";
import { RevisionList, mediaOptions } from "@/components/cms-ui";
import { savePolicy } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Policies" };
export default async function Policies({ searchParams }: { searchParams: Promise<{ restored?: string }> }) {
  const actor = await requireAdmin("content.view");
  const [list, media, sp] = await Promise.all([prisma.policy.findMany({ orderBy: { title: "asc" } }), mediaOptions(), searchParams]);
  const canPublish = actor.permissions.has("content.publish");
  return (
    <>
      <PageTitle title="Policies" description="Privacy, safeguarding, data retention, code of conduct and more. Publishing updates the effective date and saves a revision." />
      {sp.restored && <Alert tone="success" className="mb-4">Policy text restored. Review it and publish to make it effective.</Alert>}
      <div className="space-y-3">
        {list.map((p) => (
          <details key={p.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{p.title}</span><span className="text-sm text-ink-500">v{p.version} · effective {fmtDate(p.effectiveAt)}</span>
              <a href={`${env.appUrl}/policies/${p.slug}`} target="_blank" className="text-sm text-brand-700">view ↗</a>
              <span className="ml-auto"><StatusBadge status={p.status} /></span>
            </summary>
            <div className="grid gap-5 border-t border-ink-100 p-5 xl:grid-cols-[1fr_320px]">
            <ActionForm action={savePolicy} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <div className="grid gap-3 md:grid-cols-[2fr_1fr]"><FInput name="title" label="Title" defaultValue={p.title} /><FInput name="version" label="Version" defaultValue={p.version} /></div>
              <FInput name="summary" label="Summary" defaultValue={p.summary ?? ""} />
              <MarkdownEditor name="body" label="Policy text" rows={14} defaultValue={p.body} media={media} />
              {p.status === "PUBLISHED" && !canPublish && <p className="text-xs text-ink-500">This policy is published, so only publishers can change it.</p>}
              <div className="flex gap-2">
                <button name="publish" value="0" className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">Save draft</button>
                {canPublish && <button name="publish" value="1" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">Publish</button>}
              </div>
            </ActionForm>
            <RevisionList kind="policy" id={p.id} actor={actor} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
