import { prisma } from "@ysb/db";
import { env } from "@ysb/core";
import { PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionForm, FInput, FTextarea } from "@/components/form";
import { savePolicy } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Policies" };
export default async function Policies() {
  const actor = await requireAdmin("content.view");
  const list = await prisma.policy.findMany({ orderBy: { title: "asc" } });
  return (
    <>
      <PageTitle title="Policies" description="Privacy, safeguarding, data retention, code of conduct and more. Publishing updates the effective date." />
      <div className="space-y-3">
        {list.map((p) => (
          <details key={p.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{p.title}</span><span className="text-sm text-ink-500">v{p.version} · effective {fmtDate(p.effectiveAt)}</span>
              <a href={`${env.appUrl}/policies/${p.slug}`} target="_blank" className="text-sm text-brand-700">view ↗</a>
              <span className="ml-auto"><StatusBadge status={p.status} /></span>
            </summary>
            <ActionForm action={savePolicy} className="space-y-3 border-t border-ink-100 p-5">
              <input type="hidden" name="id" value={p.id} />
              <div className="grid gap-3 md:grid-cols-[2fr_1fr]"><FInput name="title" label="Title" defaultValue={p.title} /><FInput name="version" label="Version" defaultValue={p.version} /></div>
              <FInput name="summary" label="Summary" defaultValue={p.summary ?? ""} />
              <FTextarea name="body" label="Policy text (Markdown)" rows={12} defaultValue={p.body} />
              <div className="flex gap-2">
                <button name="publish" value="0" className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">Save draft</button>
                {actor.permissions.has("content.publish") && <button name="publish" value="1" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">Publish</button>}
              </div>
            </ActionForm>
          </details>
        ))}
      </div>
    </>
  );
}
