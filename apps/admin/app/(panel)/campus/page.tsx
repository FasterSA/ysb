import { prisma } from "@ysb/db";
import { campus, env, DIVISIONS_ORDER } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, Table, Tabs, Td, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { approveExec, assignClubRole, assignCoordinator, clubStatus, decideCampus, reviewClubReport, saveInstitution } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Campus" };
export default async function Campus({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await requireAdmin("campus.view");
  const tab = (await searchParams).tab ?? "applications";
  const manage = actor.permissions.has("campus.manage");
  const [apps, clubs, insts, divisions, coords, pendingExec, reports] = await Promise.all([
    campus.listCampusApplications(actor, "PENDING"),
    prisma.club.findMany({ orderBy: { name: "asc" }, include: { institution: { include: { district: true } }, _count: { select: { members: { where: { status: "APPROVED" } }, markets: true, reports: true } }, ambassadors: { where: { active: true }, include: { user: { select: { email: true } } } } } }),
    prisma.institution.findMany({ orderBy: { name: "asc" }, include: { district: true, _count: { select: { clubs: true } } } }),
    prisma.division.findMany({ include: { districts: { orderBy: { name: "asc" } } } }),
    prisma.districtCoordinator.findMany({ where: { active: true }, include: { user: { select: { email: true, profile: { select: { fullName: true } } } } } }),
    prisma.clubExecutiveMember.findMany({ where: { approved: false }, include: { club: true, member: { include: { user: { select: { profile: { select: { fullName: true } } } } } } } }),
    campus.regionalReports(actor),
  ]);
  divisions.sort((a, b) => DIVISIONS_ORDER.indexOf(a.id) - DIVISIONS_ORDER.indexOf(b.id));
  const districts = divisions.flatMap((d) => d.districts);
  const divCoords = await prisma.divisionalCoordinator.findMany({ where: { active: true }, include: { user: { select: { email: true } } } });
  return (
    <>
      <PageTitle title="Campus management" description="Review club applications, manage institutions, clubs, executives and coordinators." />
      <Tabs current={tab} tabs={[{ key: "applications", label: "Applications", count: apps.length, href: "?tab=applications" }, { key: "clubs", label: "Clubs", count: clubs.length, href: "?tab=clubs" }, { key: "institutions", label: "Institutions", count: insts.length, href: "?tab=institutions" }, { key: "coordinators", label: "Coordinators", href: "?tab=coordinators" }, { key: "executives", label: "Executive approvals", count: pendingExec.length, href: "?tab=executives" }, { key: "reports", label: "Club reports", count: reports.filter((r) => r.status === "SUBMITTED").length, href: "?tab=reports" }]} />
      {tab === "applications" && (apps.length ? (
        <div className="space-y-4">
          {apps.map((a) => (
            <Card key={a.id}>
              <CardHeader title={`${a.clubName} — ${a.institutionName}`} description={`${a.institutionType.toLowerCase()} · ${districts.find((d) => d.id === a.districtId)?.name} · submitted ${fmtDate(a.createdAt)} by ${a.organiserName} (${a.organiser.email})`} action={<StatusBadge status={a.status} />} />
              <div className="grid gap-6 p-5 lg:grid-cols-2">
                <dl className="space-y-2 text-sm">
                  <div><dt className="text-ink-500">Faculty advisor</dt><dd>{a.facultyAdvisorName} · {a.facultyAdvisorEmail}</dd></div>
                  <div><dt className="text-ink-500">Safeguarding lead</dt><dd>{a.safeguardingLeadName ?? "—"}</dd></div>
                  <div><dt className="text-ink-500">Institutional approval</dt><dd>{a.institutionalApproval ? "Confirmed by applicant" : "Not confirmed"}</dd></div>
                  <div><dt className="text-ink-500">Proposed activities</dt><dd className="whitespace-pre-line">{a.proposedActivities}</dd></div>
                </dl>
                {manage ? (
                  <ActionForm action={decideCampus} className="space-y-3">
                    <input type="hidden" name="id" value={a.id} />
                    <FSelect name="decision" label="Decision" options={[{ value: "APPROVED", label: "Approve — provision club dashboard" }, { value: "MORE_INFO", label: "Request more information" }, { value: "REJECTED", label: "Reject" }]} />
                    <FTextarea name="note" label="Note to the organiser" rows={2} hint="Required unless approving." />
                    <Submit>Record decision</Submit>
                  </ActionForm>
                ) : <p className="text-sm text-ink-500">Read-only. Campus managers decide applications.</p>}
              </div>
            </Card>
          ))}
        </div>
      ) : <EmptyState title="No pending applications" body="New campus applications appear here." />)}
      {tab === "clubs" && (
        <Card>
          <Table head={["Club", "Institution", "Members", "Markets", "Reports", "Ambassador", "Status", manage ? "Manage" : ""]} minWidth={1100}>
            {clubs.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium">{c.name}<p className="text-xs text-ink-500">Advisor: {c.facultyAdvisorName ?? "—"}</p></Td>
                <Td className="text-ink-500">{c.institution.name}<br />{c.institution.district.name}</Td>
                <Td className="tabular-nums">{c._count.members}</Td>
                <Td className="tabular-nums">{c._count.markets}</Td>
                <Td className="tabular-nums">{c._count.reports}</Td>
                <Td className="text-xs">{c.ambassadors.map((a) => a.user.email).join(", ") || "—"}</Td>
                <Td><StatusBadge status={c.status} /></Td>
                <Td>
                  {manage && (
                    <div className="space-y-2">
                      <ActionButton action={clubStatus} fields={{ id: c.id, status: c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }} variant="ghost" confirm={c.status === "ACTIVE" ? "Suspend this club?" : "Reactivate this club?"}>{c.status === "ACTIVE" ? "Suspend" : "Reactivate"}</ActionButton>
                      <ActionForm action={assignClubRole} className="flex items-end gap-1">
                        <input type="hidden" name="clubId" value={c.id} />
                        <FSelect name="role" label="Assign" options={[{ value: "ambassador", label: "Ambassador" }, { value: "advisor", label: "Faculty advisor" }]} className="w-32" />
                        <FInput name="email" label="Member email" className="w-44" />
                        <Submit size="sm" variant="outline">Assign</Submit>
                      </ActionForm>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {tab === "institutions" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <Card>
            <Table head={["Institution", "Type", "District", "Clubs", "Verified"]}>
              {insts.map((i) => (
                <tr key={i.id}>
                  <Td><a href={`${env.appUrl}/campus/${i.slug}`} target="_blank" className="font-medium hover:text-brand-800">{i.name}</a></Td>
                  <Td className="text-ink-500">{i.type.toLowerCase()}</Td>
                  <Td className="text-ink-500">{i.district.name}</Td>
                  <Td className="tabular-nums">{i._count.clubs}</Td>
                  <Td>{i.verified ? <Badge tone="green">Verified</Badge> : <Badge>Unverified</Badge>}</Td>
                </tr>
              ))}
            </Table>
          </Card>
          {manage && (
            <Card className="h-fit">
              <CardHeader title="Add institution" />
              <ActionForm action={saveInstitution} className="space-y-3 p-5" onSuccessReset>
                <FInput name="name" label="Name" required />
                <FSelect name="type" label="Type" options={["UNIVERSITY", "COLLEGE", "SCHOOL", "MADRASAH", "POLYTECHNIC", "OTHER"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
                <FSelect name="districtId" label="District" required placeholder="Select" options={districts.map((d) => ({ value: d.id, label: d.name }))} />
                <FInput name="website" label="Website" />
                <FCheckbox name="verified" label="Verified through official contact" />
                <Submit size="sm">Save</Submit>
              </ActionForm>
            </Card>
          )}
        </div>
      )}
      {tab === "coordinators" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="District coordinators" />
            <ul className="divide-y divide-ink-100 text-sm">{coords.map((c) => <li key={c.id} className="flex justify-between px-5 py-2.5"><span>{c.user.profile?.fullName} · {c.user.email}</span><span className="text-ink-500">{districts.find((d) => d.id === c.districtId)?.name}</span></li>)}{!coords.length && <li className="px-5 py-4 text-ink-500">None assigned</li>}</ul>
            <CardHeader title="Divisional coordinators" className="border-t" />
            <ul className="divide-y divide-ink-100 text-sm">{divCoords.map((c) => <li key={c.id} className="flex justify-between px-5 py-2.5"><span>{c.user.email}</span><span className="text-ink-500">{divisions.find((d) => d.id === c.divisionId)?.name}</span></li>)}{!divCoords.length && <li className="px-5 py-4 text-ink-500">None assigned</li>}</ul>
          </Card>
          {manage && (
            <Card className="h-fit">
              <CardHeader title="Assign coordinator" description="The member must already have a YSB account." />
              <div className="space-y-6 p-5">
                <ActionForm action={assignCoordinator} className="space-y-3">
                  <input type="hidden" name="kind" value="district" />
                  <FInput name="email" label="Member email" required />
                  <FSelect name="regionId" label="District" options={districts.map((d) => ({ value: d.id, label: d.name }))} />
                  <Submit size="sm">Assign district coordinator</Submit>
                </ActionForm>
                <ActionForm action={assignCoordinator} className="space-y-3 border-t border-ink-100 pt-5">
                  <input type="hidden" name="kind" value="division" />
                  <FInput name="email" label="Member email" required />
                  <FSelect name="regionId" label="Division" options={divisions.map((d) => ({ value: d.id, label: d.name }))} />
                  <Submit size="sm">Assign divisional coordinator</Submit>
                </ActionForm>
              </div>
            </Card>
          )}
        </div>
      )}
      {tab === "executives" && (pendingExec.length ? (
        <Card>
          <ul className="divide-y divide-ink-100">
            {pendingExec.map((e) => <li key={e.id} className="flex items-center justify-between px-5 py-3 text-sm"><span>{e.member.user.profile?.fullName} · {e.position} · {e.club.name}</span>{manage && <ActionButton action={approveExec} fields={{ id: e.id }} variant="primary">Approve</ActionButton>}</li>)}
          </ul>
        </Card>
      ) : <EmptyState title="No executive positions awaiting approval" />)}
      {tab === "reports" && (
        <Card>
          <Table head={["Club", "District", "Month", "Activities", "Participants", "Status", ""]} minWidth={900}>
            {reports.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium">{r.club.name}</Td>
                <Td className="text-ink-500">{r.club.institution.district.name}</Td>
                <Td>{r.month}</Td>
                <Td className="tabular-nums">{r.activities}</Td>
                <Td className="tabular-nums">{r.participants}</Td>
                <Td><StatusBadge status={r.status} /></Td>
                <Td>{r.status === "SUBMITTED" && <div className="flex gap-1"><ActionButton action={reviewClubReport} fields={{ id: r.id, decision: "REVIEWED" }} variant="primary">Accept</ActionButton><ActionButton action={reviewClubReport} fields={{ id: r.id, decision: "RETURNED", note: "Please add more detail." }}>Return</ActionButton></div>}</Td>
              </tr>
            ))}
          </Table>
          {!reports.length && <p className="p-5 text-sm text-ink-500">No reports submitted yet.</p>}
        </Card>
      )}
    </>
  );
}
