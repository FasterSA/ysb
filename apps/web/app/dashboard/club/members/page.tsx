import { Card, EmptyState, PageTitle, StatusBadge, Table, Td, Tabs, fmtDate } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { clubMemberDecisionAction } from "@/app/actions/member";
import { clubCtx } from "@/lib/club";
import { requireActor } from "@/lib/session";

export default async function Members({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await requireActor();
  const d = await clubCtx(actor);
  if (!d || !d.canManage) return <EmptyState title="Club management is available to the executive committee, faculty advisor and campus ambassador." />;
  const tab = (await searchParams).tab ?? "pending";
  const list = d.club.members.filter((m) => (tab === "pending" ? m.status === "PENDING" : m.status === "APPROVED"));
  return (
    <>
      <PageTitle title="Members" description={`${d.club.name} · new members are approved by the executive committee.`} />
      <Tabs current={tab} tabs={[{ key: "pending", label: "Pending", href: "?tab=pending", count: d.club.members.filter((m) => m.status === "PENDING").length }, { key: "approved", label: "Members", href: "?tab=approved", count: d.club.members.filter((m) => m.status === "APPROVED").length }]} />
      {list.length ? (
        <Card>
          <Table head={["Name", "Requested", "Note", "Status", ""]}>
            {list.map((m) => (
              <tr key={m.id}>
                <Td className="font-medium">
                  {m.user.profile?.fullName}
                  {m.user.profile?.isMinor && <span className="ml-2 text-xs text-amber-700">under 18</span>}
                </Td>
                <Td className="text-ink-500">{fmtDate(m.createdAt)}</Td>
                <Td className="max-w-xs text-ink-500">{m.note}</Td>
                <Td>
                  <StatusBadge status={m.status} />
                  {m.executive && <span className="ml-2 text-xs text-ink-500">{m.executive.position}</span>}
                </Td>
                <Td>
                  {m.status === "PENDING" && (
                    <div className="flex gap-2">
                      <ActionButton action={clubMemberDecisionAction} fields={{ id: m.id, decision: "APPROVED" }} variant="primary">Approve</ActionButton>
                      <ActionButton action={clubMemberDecisionAction} fields={{ id: m.id, decision: "REJECTED" }}>Decline</ActionButton>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title={tab === "pending" ? "No pending requests" : "No members yet"} />
      )}
    </>
  );
}
