import Link from "next/link";
import { prisma } from "@ysb/db";
import { awards } from "@ysb/core";
import { ButtonLink, Card, CardHeader, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function Competitions() {
  const actor = await requireActor();
  const [events, p, noms] = await Promise.all([
    prisma.event.findMany({ where: { status: "PUBLISHED", deletedAt: null, type: { in: ["PITCH", "COMPETITION", "CAMPUS_DAY"] }, startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 12 }),
    awards.currentProgramme(),
    awards.myNominations(actor),
  ]);
  return (
    <>
      <PageTitle title="Competitions" description="Pitch competitions, campus challenges and the national awards." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Upcoming pitch events & challenges" />
          <ul className="divide-y divide-ink-100">
            {events.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 px-5 py-3 text-sm">
                <Link href={`/events/${e.slug}`} className="font-medium hover:text-brand-800">{e.title}</Link>
                <span className="text-ink-500">{fmtDate(e.startsAt)}</span>
              </li>
            ))}
            {!events.length && <li className="px-5 py-6 text-sm text-ink-500">No upcoming competitions.</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title={p?.title ?? "National awards"} action={p && awards.nominationsOpen(p) ? <ButtonLink size="sm" href="/awards/nominate">Nominate</ButtonLink> : undefined} />
          <ul className="divide-y divide-ink-100">
            {noms.map((n) => (
              <li key={n.id} className="flex justify-between px-5 py-3 text-sm">
                <span>{n.business.name} · {n.category.name}</span>
                <StatusBadge status={n.status} />
              </li>
            ))}
            {!noms.length && <li className="px-5 py-6 text-sm text-ink-500">Student ventures can enter “Best Student Startup” and “Best Campus Entrepreneur”.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
