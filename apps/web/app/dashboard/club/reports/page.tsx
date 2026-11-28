import { Card, CardHeader, EmptyState, PageTitle, StatusBadge, Table, Td } from "@ysb/ui";
import { ActionForm, FInput, FTextarea, Submit } from "@/components/form";
import { activityReportAction } from "@/app/actions/member";
import { clubCtx } from "@/lib/club";
import { requireActor } from "@/lib/session";

export default async function Reports() {
  const actor = await requireActor();
  const d = await clubCtx(actor);
  if (!d || !d.canManage) return <EmptyState title="Not available" body="Activity reports are submitted by club leadership." />;
  const month = new Date().toISOString().slice(0, 7);
  return (
    <>
      <PageTitle title="Activity reports" description="Monthly reports go to your district coordinator." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <Table head={["Month", "Activities", "Participants", "Status", "Reviewer note"]}>
            {d.club.reports.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium">{r.month}</Td>
                <Td className="tabular-nums">{r.activities}</Td>
                <Td className="tabular-nums">{r.participants}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                </Td>
                <Td className="text-ink-500">{r.reviewNote}</Td>
              </tr>
            ))}
            {!d.club.reports.length && (
              <tr>
                <Td colSpan={5} className="text-center text-ink-500">No reports yet.</Td>
              </tr>
            )}
          </Table>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Monthly report" />
          <ActionForm action={activityReportAction} className="space-y-4 p-5">
            <input type="hidden" name="clubId" value={d.club.id} />
            <FInput name="month" label="Month" type="month" defaultValue={month} required />
            <div className="grid grid-cols-2 gap-3">
              <FInput name="activities" label="Activities held" type="number" min={0} defaultValue={0} />
              <FInput name="participants" label="Participants" type="number" min={0} defaultValue={0} />
            </div>
            <FTextarea name="summary" label="Summary" required rows={5} placeholder="What happened this month, outcomes, issues…" />
            <div className="flex gap-2">
              <button name="submit" value="0" className="h-10 rounded-lg border border-ink-300 px-4 text-sm hover:bg-ink-50">Save draft</button>
              <button name="submit" value="1" className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">Submit to coordinator</button>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
