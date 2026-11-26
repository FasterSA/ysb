import Link from "next/link";
import { learning, network } from "@ysb/core";
import { ButtonLink, Card, CardHeader, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function MyOpps() {
  const actor = await requireActor();
  const [apps, saved] = await Promise.all([learning.myApplications(actor), network.savedItems(actor)]);
  return (
    <>
      <PageTitle title="Opportunities" description="Track where you've applied and what you've saved." actions={<ButtonLink href="/opportunities">Browse all</ButtonLink>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Application tracker" />
          <ul className="divide-y divide-ink-100">
            {apps.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <Link href={`/opportunities/${a.opportunity.slug}`} className="font-medium hover:text-brand-800">{a.opportunity.title}</Link>
                <StatusBadge status={a.status === "in_review" ? "REVIEWING" : a.status === "applied" ? "SUBMITTED" : a.status === "accepted" ? "ACCEPTED" : a.status.toUpperCase()} />
              </li>
            ))}
            {!apps.length && <li className="px-5 py-6 text-sm text-ink-500">Mark opportunities as applied to track them here.</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Saved opportunities" />
          <ul className="divide-y divide-ink-100">
            {saved.opportunities.map((o) => (
              <li key={o.id} className="flex justify-between gap-3 px-5 py-3 text-sm">
                <Link href={`/opportunities/${o.slug}`} className="font-medium hover:text-brand-800">{o.title}</Link>
                <span className="text-ink-500">{o.deadline ? `Closes ${fmtDate(o.deadline)}` : "Rolling"}</span>
              </li>
            ))}
            {!saved.opportunities.length && <li className="px-5 py-6 text-sm text-ink-500">Nothing saved yet.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
