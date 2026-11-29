import Link from "next/link";
import { approvals, members } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, Table, Td, fmtDate } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, Submit } from "@/components/form";
import { createStaffAccount, saveApprovalRule } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Staff & approval workflows" };

export default async function StaffAndApprovalsPage() {
  const actor = await requireAdmin("roles.manage");
  const canApprovals = actor.permissions.has("settings.manage");
  const [staff, roles, rules] = await Promise.all([
    members.listStaffAccounts(actor),
    members.listRoles(actor),
    canApprovals ? approvals.listApprovalRules(actor) : Promise.resolve([]),
  ]);
  const staffRoles = roles.filter((r) => r.isStaff && !r.disabled);

  return (
    <>
      <PageTitle
        title="Staff accounts & approval workflows"
        description="Provision Admin Panel staff accounts with least-privilege roles and configure direct vs approval-based publishing rules per content type."
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Admin Panel staff" description={`${staff.length} staff accounts with Admin Panel access`} />
          <Table head={["Staff member", "Roles", "2FA", "Sessions", "Last login"]}>
            {staff.map((u) => (
              <tr key={u.id}>
                <Td>
                  <Link href={`/members/${u.id}`} className="font-medium hover:text-brand-700">
                    {u.profile?.fullName ?? u.email}
                  </Link>
                  <p className="text-xs text-ink-500">{u.email}</p>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <Badge key={r.id} tone={r.role.disabled ? "red" : r.role.isStaff ? "navy" : "outline"}>
                        {r.role.name}{r.role.disabled ? " (disabled)" : ""}
                      </Badge>
                    ))}
                  </div>
                </Td>
                <Td>{u.totpEnabledAt ? <Badge tone="green">Enabled</Badge> : <Badge tone="amber">Pending</Badge>}</Td>
                <Td className="tabular-nums text-xs text-ink-600">{u._count.sessions}</Td>
                <Td className="text-xs text-ink-500">{u.lastLoginAt ? fmtDate(u.lastLoginAt) : "Never"}</Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Create staff account" description="Creates an active staff account with a one-time temporary password (shown once)." />
          <ActionForm action={createStaffAccount} className="space-y-3 p-5" onSuccessReset>
            <FInput name="fullName" label="Full name" required placeholder="e.g. Nadia Rahman" />
            <FInput name="email" type="email" label="Work email" required placeholder="nadia@youthstartupbd.org" />
            <FSelect
              name="roleKey"
              label="Assigned staff role"
              options={staffRoles.map((r) => ({ value: r.key, label: r.name }))}
              defaultValue={staffRoles.find((r) => r.key === "editor")?.key ?? staffRoles[0]?.key ?? ""}
            />
            <Submit size="sm">Create staff account</Submit>
          </ActionForm>
        </Card>
      </div>

      {canApprovals && (
        <Card className="mt-6">
          <CardHeader
            title="Per-module approval rules"
            description="Choose whether each content type requires reviewer approval (1–3 stages) or permits direct publishing by authorized roles."
          />
          <div className="divide-y divide-ink-100">
            {rules.map((r) => (
              <div key={r.key} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-56">
                  <p className="font-medium">{r.label}</p>
                  <p className="text-xs text-ink-500">{r.description}</p>
                </div>
                <ActionForm action={saveApprovalRule} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="entityType" value={r.key} />
                  <FCheckbox name="requireApproval" label="Require approval" defaultChecked={r.requireApproval} />
                  <FSelect
                    name="stages"
                    label="Stages"
                    defaultValue={String(r.stages)}
                    options={[
                      { value: "1", label: "1 stage" },
                      { value: "2", label: "2 stages" },
                      { value: "3", label: "3 stages" },
                    ]}
                    className="w-28"
                  />
                  <Submit size="sm" variant="outline">Save</Submit>
                </ActionForm>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
