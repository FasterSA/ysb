import { prisma } from "@ysb/db";
import { awards } from "@ysb/core";
import { Card, CardHeader, PageTitle, Table, Td } from "@ysb/ui";
import { ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { addJury, assignJury } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Jury" };
export default async function Jury() {
  const actor = await requireAdmin("awards.manage");
  const [jury, noms] = await Promise.all([awards.listJury(actor), prisma.nomination.findMany({ where: { status: { in: ["ELIGIBLE", "UNDER_JURY_REVIEW"] } }, include: { business: true, category: true, _count: { select: { assignments: true } } } })]);
  return (
    <>
      <PageTitle title="Jury management" description="Jury members see only their assigned nominations and must declare conflicts of interest. Submitted scores are locked." />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title="Jury members" />
          <Table head={["Member", "Expertise", "Assigned", "Scored", "Conflicts"]} minWidth={520}>
            {jury.map((j) => (
              <tr key={j.id}><Td>{j.user.profile?.fullName}<p className="text-xs text-ink-500">{j.user.email}</p></Td><Td className="text-xs">{j.expertise}</Td><Td className="tabular-nums">{j.assignments.length}</Td><Td className="tabular-nums">{j.assignments.filter((a) => a.score?.lockedAt).length}</Td><Td className="tabular-nums">{j.assignments.filter((a) => a.hasConflict).length}</Td></tr>
            ))}
          </Table>
          <ActionForm action={addJury} className="flex flex-wrap items-end gap-2 border-t border-ink-100 p-5" onSuccessReset>
            <FInput name="email" label="Member email" required />
            <FInput name="expertise" label="Expertise" />
            <Submit size="md">Add jury member</Submit>
          </ActionForm>
        </Card>
        <Card>
          <CardHeader title="Assign nomination" description="At least two jury members per nomination." />
          <ActionForm action={assignJury} className="space-y-3 p-5">
            <FSelect name="nominationId" label="Eligible nomination" required placeholder="Select" options={noms.map((n) => ({ value: n.id, label: `${n.business.name} — ${n.category.name} (${n._count.assignments} assigned)` }))} />
            <FSelect name="juryMemberId" label="Jury member" required placeholder="Select" options={jury.filter((j) => j.active).map((j) => ({ value: j.id, label: j.user.profile?.fullName ?? j.user.email }))} />
            <Submit>Assign</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
