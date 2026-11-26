import Link from "next/link";
import { prisma } from "@ysb/db";
import { campus, mentorship, members, awards, events } from "@ysb/core";
import { Alert, ButtonLink, Card, CardHeader, EmptyState, PageTitle, Stat, StatusBadge, fmtDate, fmtDateTime } from "@ysb/ui";
import { activeRole, ROLE_TITLES } from "@/lib/dash";
import { requireActor } from "@/lib/session";
import { ActionButton } from "@/components/form";
import { resendVerificationAction } from "@/app/actions/auth";

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Overview({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const actor = await requireActor();
  const { role } = await activeRole(actor);
  const [user, notes] = await Promise.all([prisma.user.findUniqueOrThrow({ where: { id: actor.id }, select: { emailVerifiedAt: true, profile: { select: { isMinor: true, guardianConsentAt: true, onboardedAt: true } } } }), members.myNotifications(actor, 5)]);
  const first = actor.name.split(" ")[0];
  const banner = (
    <>
      {!user.emailVerifiedAt && (
        <Alert tone="warning" className="mb-4" title="Confirm your email address">
          <div className="flex flex-wrap items-center gap-3">
            <span>We sent a verification link when you registered.</span>
            <ActionButton action={resendVerificationAction} variant="outline">
              Resend link
            </ActionButton>
          </div>
        </Alert>
      )}
      {user.profile?.isMinor && !user.profile.guardianConsentAt && (
        <Alert tone="info" className="mb-4" title="Guardian consent pending">
          Your parent or guardian has been emailed a consent link. Until they confirm, you can use online features but not register for in-person events.
        </Alert>
      )}
    </>
  );
  const recent = (
    <Card>
      <CardHeader title="Recent notifications" action={<Link href="/dashboard/notifications" className="text-sm font-medium text-brand-700">View all</Link>} />
      {notes.length ? (
        <ul className="divide-y divide-ink-100">
          {notes.map((n) => (
            <li key={n.id} className="px-5 py-3">
              <p className={`text-sm ${n.readAt ? "" : "font-medium"}`}>{n.title}</p>
              <p className="text-xs text-ink-500">
                {n.body} · {fmtDate(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-ink-500">You're all caught up.</p>
      )}
    </Card>
  );

  if (role === "founder" || role === "student") {
    const [biz, regs, mreq, noms, conns, ideas, club] = await Promise.all([
      prisma.business.findMany({ where: { ownerId: actor.id, deletedAt: null }, select: { id: true, name: true, verificationStatus: true } }),
      events.myRegistrations(actor),
      prisma.mentorshipRequest.count({ where: { menteeId: actor.id, status: { in: ["PENDING", "ACCEPTED"] } } }),
      prisma.nomination.count({ where: { nominatorId: actor.id, status: { not: "WITHDRAWN" } } }),
      prisma.connection.count({ where: { status: "ACCEPTED", OR: [{ requesterId: actor.id }, { addresseeId: actor.id }] } }),
      prisma.startupIdea.count({ where: { userId: actor.id } }),
      prisma.clubMember.findFirst({ where: { userId: actor.id }, include: { club: true } }),
    ]);
    const upcoming = regs.filter((r) => r.event.startsAt > new Date()).slice(0, 3);
    return (
      <>
        {banner}
        <PageTitle title={`${greeting()}, ${first}`} description={role === "founder" ? "Here's what's happening across your ventures and network." : "Your campus, ideas and learning in one place."} actions={role === "founder" ? <ButtonLink href="/dashboard/businesses/new">Add business</ButtonLink> : <ButtonLink href="/dashboard/ideas">Log a startup idea</ButtonLink>} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {role === "founder" ? <Stat label="Businesses" value={biz.length} href="/dashboard/businesses" hint={`${biz.filter((b) => b.verificationStatus === "VERIFIED").length} verified`} /> : <Stat label="Startup ideas" value={ideas} href="/dashboard/ideas" />}
          <Stat label="Connections" value={conns} href="/dashboard/network" />
          <Stat label="Upcoming events" value={upcoming.length} href="/dashboard/events" />
          {role === "founder" ? <Stat label="Award nominations" value={noms} href="/dashboard/awards" /> : <Stat label="Mentorship (open)" value={mreq} href="/dashboard/mentorship" />}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {role === "founder" ? (
            <Card>
              <CardHeader title="Your businesses" action={<Link href="/dashboard/businesses" className="text-sm font-medium text-brand-700">Manage</Link>} />
              {biz.length ? (
                <ul className="divide-y divide-ink-100">
                  {biz.map((b) => (
                    <li key={b.id} className="flex items-center justify-between px-5 py-3">
                      <Link href={`/dashboard/businesses/${b.id}`} className="text-sm font-medium hover:text-brand-800">
                        {b.name}
                      </Link>
                      <StatusBadge status={b.verificationStatus} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState className="m-4" title="No businesses yet" body="One founder account can manage several ventures. Each needs separate verification." action={<ButtonLink href="/dashboard/businesses/new">Add a business</ButtonLink>} />
              )}
            </Card>
          ) : (
            <Card>
              <CardHeader title="My campus club" />
              <div className="px-5 py-4 text-sm">
                {club ? (
                  <p>
                    {club.club.name} — <StatusBadge status={club.status} />
                  </p>
                ) : (
                  <p className="text-ink-500">
                    You haven't joined a club. <Link href="/campus" className="font-medium text-brand-700">Find your campus</Link> or <Link href="/campus/apply" className="font-medium text-brand-700">start one</Link>.
                  </p>
                )}
              </div>
            </Card>
          )}
          {recent}
          <Card className="lg:col-span-2">
            <CardHeader title="Upcoming events" action={<Link href="/events" className="text-sm font-medium text-brand-700">Browse events</Link>} />
            {upcoming.length ? (
              <ul className="divide-y divide-ink-100">
                {upcoming.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={`/events/${r.event.slug}`} className="font-medium hover:text-brand-800">
                      {r.event.title}
                    </Link>
                    <span className="text-ink-500">{fmtDateTime(r.event.startsAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No upcoming registrations.</p>
            )}
          </Card>
        </div>
      </>
    );
  }

  if (role === "mentor") {
    const o = await mentorship.mentorOverview(actor);
    if (!o)
      return (
        <>
          {banner}
          <PageTitle title={`${greeting()}, ${first}`} />
          <EmptyState title="Set up your mentor profile" body="Tell founders what you can help with. The mentor team reviews new profiles." action={<ButtonLink href="/dashboard/expertise">Create mentor profile</ButtonLink>} />
        </>
      );
    const pending = o.requests.filter((r) => r.status === "PENDING");
    const sessions = o.requests.flatMap((r) => r.sessions.map((s) => ({ ...s, mentee: r.mentee.profile?.fullName })));
    const upcoming = sessions.filter((s) => s.status === "SCHEDULED").sort((a, b) => +a.scheduledAt - +b.scheduledAt);
    return (
      <>
        {banner}
        <PageTitle title="Mentor workspace" description="Thank you for volunteering your time." actions={<ButtonLink href="/dashboard/requests">Review requests ({pending.length})</ButtonLink>} />
        {o.mentor.approvalStatus !== "APPROVED" && (
          <Alert tone="info" className="mb-4">
            Your mentor profile is <StatusBadge status={o.mentor.approvalStatus} />. Founders will see you once it's approved.
          </Alert>
        )}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Pending requests" value={pending.length} href="/dashboard/requests" />
          <Stat label="Active mentees" value={o.requests.filter((r) => r.status === "ACCEPTED").length} />
          <Stat label="Upcoming sessions" value={upcoming.length} href="/dashboard/sessions" />
          <Stat label="Sessions completed" value={sessions.filter((s) => s.status === "COMPLETED").length} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Next sessions" />
            {upcoming.length ? (
              <ul className="divide-y divide-ink-100">
                {upcoming.slice(0, 5).map((s) => (
                  <li key={s.id} className="px-5 py-3 text-sm">
                    <span className="font-medium">{s.mentee}</span> · {fmtDateTime(s.scheduledAt)} · {s.channel}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No sessions scheduled.</p>
            )}
          </Card>
          {recent}
        </div>
      </>
    );
  }

  if (role === "investor") {
    const inv = await mentorship.investorOverview(actor);
    return (
      <>
        {banner}
        <PageTitle title="Investor workspace" description="Discover verified ventures that opted in. Founders decide whether to accept introductions." actions={<ButtonLink href="/dashboard/discover">Discover startups</ButtonLink>} />
        {!inv ? (
          <EmptyState title="Complete your investor profile" action={<ButtonLink href="/dashboard/settings#investor">Set up profile</ButtonLink>} />
        ) : (
          <>
            {inv.approvalStatus !== "APPROVED" && <Alert className="mb-4">Your investor profile is awaiting approval.</Alert>}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <Stat label="Introductions requested" value={inv.introductions.length} />
              <Stat label="Accepted" value={inv.introductions.filter((i) => i.status === "ACCEPTED").length} />
              <Stat label="Pending" value={inv.introductions.filter((i) => i.status === "PENDING").length} />
            </div>
            <Card className="mt-6">
              <CardHeader title="Introductions" />
              {inv.introductions.length ? (
                <ul className="divide-y divide-ink-100">
                  {inv.introductions.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span>
                        <Link href={`/startups/${i.business.slug}`} className="font-medium hover:text-brand-800">
                          {i.business.name}
                        </Link>{" "}
                        · {i.founder.name}
                        {i.founder.email && (
                          <>
                            {" "}
                            · <a className="text-brand-700" href={`mailto:${i.founder.email}`}>{i.founder.email}</a>
                          </>
                        )}
                      </span>
                      <StatusBadge status={i.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-ink-500">No introductions yet.</p>
              )}
            </Card>
          </>
        )}
      </>
    );
  }

  if (role === "campus_ambassador" || role === "club_executive" || role === "faculty_advisor") {
    const d = await campus.clubForDashboard(actor);
    if (!d) return <EmptyState title="No club assigned yet" body="Once your club or assignment is approved, it will appear here." />;
    const c = d.club;
    const pending = c.members.filter((m) => m.status === "PENDING").length;
    const sales = c.markets.flatMap((m) => m.stalls.flatMap((s) => s.sales)).reduce((a, s) => a + s.amountBdt, 0);
    return (
      <>
        {banner}
        {(await searchParams).applied && <Alert tone="success" className="mb-4">Campus application submitted.</Alert>}
        <PageTitle eyebrow={ROLE_TITLES[role]} title={c.name} description={`${c.institution.name} · ${c.institution.district.name}, ${c.institution.district.division.name}`} actions={<ButtonLink href="/dashboard/club/members" variant="outline">Members{pending ? ` (${pending} pending)` : ""}</ButtonLink>} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Members" value={c.members.filter((m) => m.status === "APPROVED").length} href="/dashboard/club/members" />
          <Stat label="Pending approvals" value={pending} href="/dashboard/club/members" />
          <Stat label="Startup Markets held" value={c.markets.filter((m) => m.status === "completed").length} href="/dashboard/club/market" />
          <Stat label="Total market sales" value={`৳${sales.toLocaleString("en-IN")}`} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Activity reports" action={<Link href="/dashboard/club/reports" className="text-sm font-medium text-brand-700">Open</Link>} />
            {c.reports.length ? (
              <ul className="divide-y divide-ink-100">
                {c.reports.slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    {r.month} <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No reports yet. Submit monthly reports to your district coordinator.</p>
            )}
          </Card>
          {recent}
        </div>
      </>
    );
  }

  if (role === "district_coordinator" || role === "divisional_coordinator") {
    const [camps, reports] = await Promise.all([campus.regionalCampuses(actor), campus.regionalReports(actor)]);
    const clubs = camps.flatMap((i) => i.clubs);
    return (
      <>
        {banner}
        <PageTitle title={role === "district_coordinator" ? "District overview" : "Division overview"} description="Campuses, clubs and reports in your region." />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Institutions" value={camps.length} href="/dashboard/region/campuses" />
          <Stat label="Active clubs" value={clubs.filter((c) => c.status === "ACTIVE").length} />
          <Stat label="Pending club applications" value={camps.reduce((a, i) => a + i.applications.length, 0)} />
          <Stat label="Reports to review" value={reports.filter((r) => r.status === "SUBMITTED").length} href="/dashboard/region/reports" />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Reports awaiting review" />
            {reports.filter((r) => r.status === "SUBMITTED").length ? (
              <ul className="divide-y divide-ink-100">
                {reports
                  .filter((r) => r.status === "SUBMITTED")
                  .slice(0, 6)
                  .map((r) => (
                    <li key={r.id} className="flex justify-between px-5 py-3 text-sm">
                      <span>
                        {r.club.name} · {r.month}
                      </span>
                      <Link href="/dashboard/region/reports" className="text-brand-700">
                        Review
                      </Link>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">Nothing to review.</p>
            )}
          </Card>
          {recent}
        </div>
      </>
    );
  }

  // jury_member
  const assignments = await awards.juryAssignments(actor);
  return (
    <>
      {banner}
      <PageTitle title="Jury workspace" description="You see only nominations assigned to you. Declare conflicts of interest before scoring. Submitted scores are locked." actions={<ButtonLink href="/dashboard/jury">Open assignments</ButtonLink>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Assigned" value={assignments.length} href="/dashboard/jury" />
        <Stat label="Scored & locked" value={assignments.filter((a) => a.score?.lockedAt).length} />
        <Stat label="To do" value={assignments.filter((a) => !a.score?.lockedAt && !a.hasConflict).length} />
      </div>
      <div className="mt-6">{recent}</div>
    </>
  );
}
