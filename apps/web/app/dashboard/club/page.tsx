import Link from "next/link";
import { prisma } from "@ysb/db";
import { Alert, ButtonLink, Card, CardHeader, EmptyState, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { clubCtx } from "@/lib/club";
import { requireActor } from "@/lib/session";

export default async function Club({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const d = await clubCtx(actor);
  const apps = await prisma.campusApplication.findMany({ where: { organiserId: actor.id }, orderBy: { createdAt: "desc" } });
  return (
    <>
      {sp.applied && <Alert tone="success" className="mb-6" title="Campus application submitted">A district coordinator will review it. You'll be notified of the decision.</Alert>}
      {apps.filter((a) => a.status !== "APPROVED").map((a) => (
        <Alert key={a.id} tone={a.status === "REJECTED" ? "error" : "info"} className="mb-4" title={`Application: ${a.clubName}`}>
          Status: <StatusBadge status={a.status} /> · submitted {fmtDate(a.createdAt)}
          {a.reviewNote && <p className="mt-1">Reviewer: {a.reviewNote}</p>}
        </Alert>
      ))}
      {!d ? (
        <EmptyState title="You're not in a campus club yet" body="Find your institution and request to join, or apply to start a club." action={<div className="flex gap-2"><ButtonLink href="/campus">Find your campus</ButtonLink><ButtonLink href="/campus/apply" variant="outline">Start a club</ButtonLink></div>} />
      ) : (
        <>
          <PageTitle title={d.club.name} description={`${d.club.institution.name} · ${d.club.institution.district.name}`} actions={<ButtonLink href={`/campus/${d.club.institution.slug}`} variant="outline">Public page</ButtonLink>} />
          {d.myMembership && d.myMembership.status !== "APPROVED" && (
            <Alert className="mb-6">
              Your membership is <StatusBadge status={d.myMembership.status} />.
            </Alert>
          )}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Institution profile" />
              <dl className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2">
                <div><dt className="text-ink-500">Institution</dt><dd>{d.club.institution.name}</dd></div>
                <div><dt className="text-ink-500">Type</dt><dd>{d.club.institution.type}</dd></div>
                <div><dt className="text-ink-500">District</dt><dd>{d.club.institution.district.name}, {d.club.institution.district.division.name}</dd></div>
                <div><dt className="text-ink-500">Faculty advisor</dt><dd>{d.club.facultyAdvisorName ?? "—"}</dd></div>
                <div><dt className="text-ink-500">Club status</dt><dd><StatusBadge status={d.club.status} /></dd></div>
                <div><dt className="text-ink-500">Members</dt><dd>{d.club.members.filter((m) => m.status === "APPROVED").length}</dd></div>
              </dl>
            </Card>
            <Card>
              <CardHeader title="Executive committee" action={d.canManage ? <Link href="/dashboard/club/committee" className="text-sm text-brand-700">Manage</Link> : undefined} />
              <ul className="divide-y divide-ink-100">
                {d.club.executives.map((e) => (
                  <li key={e.id} className="flex justify-between px-5 py-3 text-sm">
                    <span>{e.member.user.profile?.fullName} · <span className="text-ink-500">{e.position}</span></span>
                    {!e.approved && <StatusBadge status="PENDING" />}
                  </li>
                ))}
                {!d.club.executives.length && <li className="px-5 py-6 text-sm text-ink-500">No committee yet.</li>}
              </ul>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader title="Club startup ideas" />
              <ul className="divide-y divide-ink-100">
                {d.club.ideas.slice(0, 10).map((i) => (
                  <li key={i.id} className="px-5 py-3 text-sm">
                    <span className="font-medium">{i.title}</span> <span className="text-ink-500">· {i.user.profile?.fullName} · {fmtDate(i.createdAt)}</span>
                  </li>
                ))}
                {!d.club.ideas.length && <li className="px-5 py-6 text-sm text-ink-500">Members' startup idea submissions appear here.</li>}
              </ul>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
