import { campus } from "@ysb/core";
import { Card, CardHeader, EmptyState, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionForm, FTextarea } from "@/components/form";
import { reviewReportAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function RegionReports() {
  const actor = await requireActor();
  if (!actor.permissions.has("region.reports")) return <EmptyState title="Not available" />;
  const list = await campus.regionalReports(actor);
  return (
    <>
      <PageTitle title="Club activity reports" description="Review monthly reports from clubs in your region." />
      {!list.length && <EmptyState title="No reports submitted yet" />}
      <div className="space-y-4">
        {list.map((r) => (
          <Card key={r.id}>
            <CardHeader title={`${r.club.name} · ${r.month}`} description={`${r.club.institution.name}, ${r.club.institution.district.name} · ${r.activities} activities · ${r.participants} participants`} action={<StatusBadge status={r.status} />} />
            <p className="px-5 py-4 text-sm whitespace-pre-line text-ink-700">{r.summary}</p>
            {r.status === "SUBMITTED" ? (
              <ActionForm action={reviewReportAction} className="space-y-3 border-t border-ink-100 p-5">
                <input type="hidden" name="id" value={r.id} />
                <FTextarea name="note" label="Note to the club" rows={2} />
                <div className="flex gap-2">
                  <button name="decision" value="REVIEWED" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">Accept report</button>
                  <button name="decision" value="RETURNED" className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">Return for revision</button>
                </div>
              </ActionForm>
            ) : (
              r.reviewNote && <p className="border-t border-ink-100 px-5 py-3 text-sm text-ink-500">Review note: {r.reviewNote}</p>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
