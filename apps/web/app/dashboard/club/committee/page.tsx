import { Card, CardHeader, EmptyState, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm, FSelect, Submit } from "@/components/form";
import { approveExecutiveAction, setExecutiveAction } from "@/app/actions/member";
import { clubCtx } from "@/lib/club";
import { requireActor } from "@/lib/session";

const POSITIONS = ["President", "Vice President", "General Secretary", "Treasurer", "Events Lead", "Communications Lead", "Startup Market Lead", "Member"];

export default async function Committee() {
  const actor = await requireActor();
  const d = await clubCtx(actor);
  if (!d || !d.canManage) return <EmptyState title="Not available" />;
  const isAdvisor = actor.roles.some((r) => r.key === "faculty_advisor" && r.clubId === d.club.id) || actor.permissions.has("campus.manage");
  const approved = d.club.members.filter((m) => m.status === "APPROVED");
  return (
    <>
      <PageTitle title="Executive committee" description="Committee positions need approval from the faculty advisor or campus staff." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Current committee" />
          <ul className="divide-y divide-ink-100">
            {d.club.executives.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span>
                  {e.member.user.profile?.fullName} · <span className="text-ink-500">{e.position}</span>
                </span>
                <span className="flex items-center gap-2">
                  {e.approved ? <StatusBadge status="APPROVED" /> : isAdvisor ? <ActionButton action={approveExecutiveAction} fields={{ id: e.id }} variant="primary">Approve</ActionButton> : <StatusBadge status="PENDING" />}
                  <ActionButton action={setExecutiveAction} fields={{ id: e.clubMemberId, position: "" }} variant="ghost" confirm="Remove from committee?" confirmLabel="Remove">Remove</ActionButton>
                </span>
              </li>
            ))}
            {!d.club.executives.length && <li className="px-5 py-6 text-sm text-ink-500">No committee members yet.</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Assign a position" />
          <ActionForm action={setExecutiveAction} className="space-y-4 p-5">
            <FSelect name="id" label="Member" required placeholder="Select a member" options={approved.map((m) => ({ value: m.id, label: m.user.profile?.fullName ?? "Member" }))} />
            <FSelect name="position" label="Position" options={POSITIONS.map((p) => ({ value: p, label: p }))} />
            <Submit>Assign</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
