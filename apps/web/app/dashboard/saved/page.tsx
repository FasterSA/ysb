import Link from "next/link";
import { network } from "@ysb/core";
import { Card, CardHeader, EmptyState, PageTitle } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { saveItemAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Saved() {
  const actor = await requireActor();
  const s = await network.savedItems(actor);
  const groups: [string, string, { id: string; title: string; href: string }[]][] = [
    ["Opportunities", "OPPORTUNITY", s.opportunities.map((o) => ({ id: o.id, title: o.title, href: `/opportunities/${o.slug}` }))],
    ["Events", "EVENT", s.events.map((o) => ({ id: o.id, title: o.title, href: `/events/${o.slug}` }))],
    ["Startups", "BUSINESS", s.businesses.map((o) => ({ id: o.id, title: o.name, href: `/startups/${o.slug}` }))],
    ["Learning", "COURSE", s.courses.map((o) => ({ id: o.id, title: o.title, href: `/learn/${o.slug}` }))],
    ["Stories", "STORY", s.stories.map((o) => ({ id: o.id, title: o.title, href: `/stories/${o.slug}` }))],
  ];
  const total = groups.reduce((a, g) => a + g[2].length, 0);
  return (
    <>
      <PageTitle title="Saved items" />
      {!total && <EmptyState title="Nothing saved yet" body="Use “Save” on opportunities, events, startups and courses." />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {groups
          .filter((g) => g[2].length)
          .map(([title, type, items]) => (
            <Card key={type}>
              <CardHeader title={title} />
              <ul className="divide-y divide-ink-100">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={i.href} className="font-medium hover:text-brand-800">{i.title}</Link>
                    <ActionButton action={saveItemAction} fields={{ type, itemId: i.id, path: "/dashboard/saved" }} variant="ghost">Remove</ActionButton>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
      </div>
    </>
  );
}
