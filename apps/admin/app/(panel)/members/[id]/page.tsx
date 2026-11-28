import Link from "next/link";
import { prisma } from "@ysb/db";
import { members, env } from "@ysb/core";
import { Card, CardHeader, PageTitle, StatusBadge, fmtDate, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, Submit } from "@/components/form";
import { memberEdit, memberRoles, memberStatus, memberVerification } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export default async function Member({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin("members.view");
  const { id } = await params;
  const [u, roles] = await Promise.all([members.adminGetMember(actor, id), prisma.role.findMany({ orderBy: [{ isStaff: "desc" }, { name: "asc" }] })]);
  const p = u.profile;
  const unscoped = u.roles.filter((r) => !r.clubId && !r.districtId && !r.divisionId).map((r) => r.role.key);
  const scoped = u.roles.filter((r) => r.clubId || r.districtId || r.divisionId);
  return (
    <>
      <PageTitle title={p?.fullName ?? u.email} description={<>{u.email} · joined {fmtDate(u.createdAt)} · last login {fmtDateTime(u.lastLoginAt)} {p && <>· <a className="text-brand-700" href={`${env.appUrl}/founders/${p.slug}`} target="_blank">public profile ↗</a></>}</>} actions={<StatusBadge status={u.status} />} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <dl className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-500">District</dt><dd>{p?.district?.name ?? "—"}</dd></div>
            <div><dt className="text-ink-500">Institution</dt><dd>{p?.institution?.name ?? "—"}</dd></div>
            <div><dt className="text-ink-500">Primary role</dt><dd>{p?.primaryRole}</dd></div>
            <div><dt className="text-ink-500">Visibility</dt><dd>{p?.visibility} {p?.showInDirectory ? "· in directory" : "· hidden"}</dd></div>
            <div><dt className="text-ink-500">Email verified</dt><dd>{u.emailVerifiedAt ? fmtDate(u.emailVerifiedAt) : "No"}</dd></div>
            <div><dt className="text-ink-500">2FA</dt><dd>{u.totpEnabledAt ? "Enabled" : "Off"}</dd></div>
            {p?.isMinor && (
              <>
                <div><dt className="text-ink-500">Under 18</dt><dd className="text-amber-700">Yes — privacy protections apply</dd></div>
                <div><dt className="text-ink-500">Guardian</dt><dd>{p.guardianName ?? "—"} · {p.guardianEmail ?? "—"} · consent {p.guardianConsentAt ? fmtDate(p.guardianConsentAt) : "pending"}</dd></div>
              </>
            )}
          </dl>
          {actor.permissions.has("members.edit") && (
            <ActionForm action={memberEdit} className="grid gap-3 border-t border-ink-100 p-5 sm:grid-cols-2">
              <input type="hidden" name="id" value={u.id} />
              <FInput name="fullName" label="Full name" defaultValue={p?.fullName} />
              <FInput name="headline" label="Headline" defaultValue={p?.headline ?? ""} />
              <FCheckbox name="showInDirectory" label="Show in directory" defaultChecked={p?.showInDirectory} />
              <Submit size="sm" variant="outline">Save</Submit>
            </ActionForm>
          )}
        </Card>
        <Card>
          <CardHeader title="Account status" />
          {actor.permissions.has("members.status") ? (
            <ActionForm action={memberStatus} className="grid gap-3 p-5 sm:grid-cols-[180px_1fr_auto] sm:items-end">
              <input type="hidden" name="id" value={u.id} />
              <FSelect name="status" label="Status" options={["ACTIVE", "SUSPENDED", "DEACTIVATED"].map((v) => ({ value: v, label: v[0] + v.slice(1).toLowerCase() }))} defaultValue={u.status === "PENDING_EMAIL" ? "ACTIVE" : u.status} />
              <FInput name="reason" label="Reason (logged)" defaultValue={u.suspendedReason ?? ""} />
              <Submit size="md">Apply</Submit>
            </ActionForm>
          ) : <p className="p-5 text-sm text-ink-500">You can't change account status.</p>}
          {actor.permissions.has("verification.decide") && (
            <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 p-5 text-sm">
              <span>Identity verification: <StatusBadge status={p?.verificationStatus ?? "NOT_SUBMITTED"} /></span>
              <ActionButton action={memberVerification} fields={{ id: u.id, status: "VERIFIED" }} confirm="Mark this member's identity as verified?" confirmLabel="Verify">Verify</ActionButton>
              <ActionButton action={memberVerification} fields={{ id: u.id, status: "REJECTED" }} variant="ghost">Reject</ActionButton>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Roles" description="Scoped roles (club, district, division) are managed in Campus." />
          {actor.permissions.has("roles.manage") ? (
            <ActionForm action={memberRoles} className="space-y-3 p-5">
              <input type="hidden" name="id" value={u.id} />
              <div className="grid gap-2 sm:grid-cols-2">
                {roles.filter((r) => !["club_executive", "faculty_advisor", "campus_ambassador", "district_coordinator", "divisional_coordinator"].includes(r.key)).map((r) => (
                  <FCheckbox key={r.id} name="roles" value={r.key} label={r.name} description={r.isStaff ? "Staff · Admin Panel access" : undefined} defaultChecked={unscoped.includes(r.key)} />
                ))}
              </div>
              <Submit size="sm">Save roles</Submit>
            </ActionForm>
          ) : (
            <p className="p-5 text-sm">{unscoped.join(", ") || "—"}</p>
          )}
          {scoped.length > 0 && <ul className="border-t border-ink-100 px-5 py-3 text-sm text-ink-500">{scoped.map((r) => <li key={r.id}>{r.role.name} · {r.clubId ? "club" : r.districtId ?? r.divisionId}</li>)}</ul>}
        </Card>
        <Card>
          <CardHeader title="Businesses & reports" />
          <ul className="divide-y divide-ink-100 text-sm">
            {u.businessesOwned.map((b) => <li key={b.id} className="flex justify-between px-5 py-2.5"><Link href={`/startups?q=${encodeURIComponent(b.name)}`}>{b.name}</Link><StatusBadge status={b.verificationStatus} /></li>)}
            {u.reportsAgainst.map((r) => <li key={r.id} className="flex justify-between px-5 py-2.5"><span>Report: {r.reason}</span><StatusBadge status={r.status} /></li>)}
            {!u.businessesOwned.length && !u.reportsAgainst.length && <li className="px-5 py-4 text-ink-500">None</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
