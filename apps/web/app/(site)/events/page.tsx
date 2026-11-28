import Link from "next/link";
import type { Metadata } from "next";
import { events, EVENT_TYPES, EVENT_TYPE_LABEL } from "@ysb/core";
import { Pagination, cn } from "@ysb/ui";
import { EventCard } from "@/components/cards";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { getGeo } from "@/lib/geo";

export const metadata: Metadata = { title: "Events", description: "Founder meetups, campus startup days, pitch competitions and the national summit." };

export default async function Events({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [geo, res] = await Promise.all([getGeo(), events.listEvents(sp)]);
  const past = sp.when === "past";
  const filtered = Object.entries(sp).some(([k, v]) => v && !["page", "when"].includes(k));
  const tabs = [
    { key: "upcoming", label: "Upcoming", href: qs("/events", sp, { when: undefined, page: undefined }) },
    { key: "past", label: "Past events", href: qs("/events", sp, { when: "past", page: undefined }) },
  ];
  // Group by month so a long list reads like a calendar.
  const groups = new Map<string, typeof res.items>();
  for (const e of res.items) {
    const k = new Date(e.startsAt).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Dhaka" });
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return (
    <>
      <PageHeader eyebrow="YSB Events" title="Meet founders in person and online." body="Founder meetups, campus startup days, pitch competitions and the national summit. Register in a minute; your ticket and certificate live in your dashboard." crumbs={[{ label: "Events" }]} />
      <DirectoryRoot className="container-page py-10 lg:py-12">
        <nav aria-label="Event timeframe" className="mb-6 inline-flex rounded-xl bg-mist p-1">
          {tabs.map((t) => {
            const on = (t.key === "past") === past;
            return (
              <Link key={t.key} href={t.href} aria-current={on ? "page" : undefined} className={cn("rounded-lg px-4 py-2 text-small font-medium transition-colors", on ? "bg-white text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900")}>
                {t.label}
              </Link>
            );
          })}
        </nav>
        <DirectoryBar
          action="/events"
          q={sp.q}
          qPlaceholder="Search events"
          values={sp}
          hidden={past ? { when: "past" } : undefined}
          count={res.total}
          noun={past ? ["past event", "past events"] : ["upcoming event", "upcoming events"]}
          filters={[
            { name: "type", label: "Type", options: EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABEL[t] })) },
            { name: "mode", label: "Format", options: [{ value: "IN_PERSON", label: "In person" }, { value: "ONLINE", label: "Online" }, { value: "HYBRID", label: "Hybrid" }] },
            { name: "division", label: "Division", options: geo.divisions.map((d) => ({ value: d.id, label: d.name })) },
          ]}
        />
        <Results>
          {res.items.length ? (
            <div className="space-y-12">
              {[...groups].map(([month, items]) => (
                <section key={month} aria-label={month}>
                  <h2 className="title mb-4 flex items-center gap-4">
                    {month}
                    <span className="h-px flex-1 bg-ink-200" aria-hidden />
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {items.map((e) => (
                      <EventCard key={e.slug} e={e} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <DirectoryEmpty title={past ? "No past events match" : filtered ? "No upcoming events match" : "No upcoming events right now"} body={past ? "Try clearing the filters." : "New events are published regularly. Check back soon, or look at past events."} clearHref={filtered ? qs("/events", {}, { when: past ? "past" : undefined }) : undefined} />
          )}
          <Pagination page={res.page} pages={res.pages} href={(p) => qs("/events", sp, { page: p })} />
        </Results>
      </DirectoryRoot>
    </>
  );
}
