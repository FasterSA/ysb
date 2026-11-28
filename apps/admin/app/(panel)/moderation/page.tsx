import { network, env } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, fmtDateTime } from "@ysb/ui";
import { ActionForm, FCheckbox, FSelect, FTextarea, Submit } from "@/components/form";
import { resolveReport } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Moderation" };
export default async function Moderation() {
  const actor = await requireAdmin("moderation.handle");
  const list = await network.adminReports(actor);
  return (
    <>
      <PageTitle title="Moderation & safeguarding" description="Member reports. Safeguarding concerns are escalated and must be reviewed within 24 hours." />
      {!list.length && <EmptyState title="No open reports" />}
      <div className="space-y-4">
        {list.map((r) => (
          <Card key={r.id} className={r.isSafeguarding ? "border-red-300" : ""}>
            <CardHeader title={<>{r.isSafeguarding && <Badge tone="red" className="mr-2">Safeguarding</Badge>}{r.targetLabel}</>} description={`${r.reason} · reported by ${r.reporter.profile?.fullName ?? "member"} · ${fmtDateTime(r.createdAt)}`} action={<StatusBadge status={r.status} />} />
            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <div className="text-sm">
                {r.details ? <p className="text-ink-700">{r.details}</p> : <p className="text-ink-500">No details provided.</p>}
                {r.reportedUser && <p className="mt-2">Reported member: <a href={`/members/${r.reportedUser.id}`} className="text-brand-700">{r.reportedUser.profile?.fullName}</a> <StatusBadge status={r.reportedUser.status} /></p>}
                {r.targetType === "profile" && r.reportedUser?.profile && <a target="_blank" href={`${env.appUrl}/founders/${r.reportedUser.profile.slug}`} className="text-brand-700">View profile ↗</a>}
              </div>
              <ActionForm action={resolveReport} className="space-y-3">
                <input type="hidden" name="id" value={r.id} />
                <FSelect name="action" label="Outcome" options={[{ value: "REVIEWING", label: "Mark as reviewing" }, { value: "ACTIONED", label: "Actioned" }, { value: "DISMISSED", label: "Dismiss" }]} />
                <FTextarea name="resolution" label="Resolution notes (logged)" rows={2} required />
                {r.reportedUser && actor.permissions.has("members.status") && <FCheckbox name="suspend" label="Suspend the reported member" />}
                <Submit size="sm">Save</Submit>
              </ActionForm>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
