import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { directory } from "@ysb/core";
import { Button, fmtDate } from "@ysb/ui";
import { getActor } from "@/lib/session";

export const metadata = { title: "Search" };

const SHORTCUTS = [
  ["Founders", "/founders", "Young founders by district, sector and stage"],
  ["Startups", "/startups", "Youth-led ventures, from idea to growth"],
  ["Mentors", "/mentors", "Experienced operators who give focused time"],
  ["Campus Network", "/campus", "Institutions and entrepreneurship clubs"],
  ["Events", "/events", "Meetups, startup days and competitions"],
  ["Opportunities", "/opportunities", "Grants, fellowships and accelerators"],
];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const r = await directory.globalSearch(await getActor(), q);
  const groups: [string, string, { href: string; title: string; sub?: string | null }[]][] = [
    ["Founders", "/founders", r.founders.map((x) => ({ href: `/founders/${x.slug}`, title: x.fullName, sub: x.headline }))],
    ["Startups", "/startups", r.startups.map((x) => ({ href: `/startups/${x.slug}`, title: x.name, sub: x.tagline }))],
    ["Mentors", "/mentors", r.mentors.map((x) => ({ href: `/mentors/${x.user.profile?.slug}`, title: x.user.profile?.fullName ?? "", sub: x.title }))],
    ["Events", "/events", r.events.map((x) => ({ href: `/events/${x.slug}`, title: x.title, sub: fmtDate(x.startsAt) }))],
    ["Opportunities", "/opportunities", r.opportunities.map((x) => ({ href: `/opportunities/${x.slug}`, title: x.title, sub: x.organiser }))],
    ["Stories", "/stories", r.stories.map((x) => ({ href: `/stories/${x.slug}`, title: x.title }))],
  ];
  const total = groups.reduce((a, [, , g]) => a + g.length, 0);
  const searched = q.trim().length >= 2;
  return (
    <>
      <section className="border-b border-mist-200 bg-mist">
        <div className="container-page max-w-4xl py-14 lg:py-20">
          <h1 className="display-page">Search YSB</h1>
          <form action="/search" role="search" className="mt-8 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-ink-400" aria-hidden />
              <label htmlFor="sq" className="sr-only">
                Search
              </label>
              <input id="sq" name="q" type="search" defaultValue={q} autoFocus placeholder="Founders, startups, mentors, events…" className="h-14 w-full rounded-xl border border-ink-300 bg-white pr-4 pl-13 text-lead text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none" />
            </div>
            <Button type="submit" size="lg" className="h-14 rounded-xl px-7">
              Search
            </Button>
          </form>
          {searched && (
            <p className="mt-4 text-small text-ink-600" aria-live="polite">
              {total ? `${total} result${total === 1 ? "" : "s"} for “${q}”` : `No results for “${q}”. Try a district, an industry or part of a name.`}
            </p>
          )}
        </div>
      </section>
      <div className="container-page max-w-4xl py-12">
        {searched && total > 0 ? (
          <div className="space-y-10">
            {groups
              .filter(([, , g]) => g.length)
              .map(([title, href, g]) => (
                <section key={title} aria-label={title}>
                  <div className="flex items-baseline justify-between border-b border-ink-200 pb-3">
                    <h2 className="title">{title}</h2>
                    <Link href={`${href}?q=${encodeURIComponent(q)}`} className="text-small font-medium text-brand-700 link-underline">
                      Search all {title.toLowerCase()}
                    </Link>
                  </div>
                  <ul className="divide-y divide-ink-100">
                    {g.map((x) => (
                      <li key={x.href}>
                        <Link href={x.href} className="group flex items-center justify-between gap-4 py-4">
                          <span className="min-w-0">
                            <span className="title-sm block group-hover:text-brand-800">{x.title}</span>
                            {x.sub && <span className="mt-0.5 block truncate text-small text-ink-500">{x.sub}</span>}
                          </span>
                          <ArrowRight className="size-4 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        ) : (
          <section aria-labelledby="browse">
            <h2 id="browse" className="title">
              {searched ? "Browse instead" : "Or browse by section"}
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {SHORTCUTS.map(([t, h, d]) => (
                <li key={h}>
                  <Link href={h} className="group flex h-full items-center justify-between gap-4 rounded-[var(--radius-card)] border border-ink-200 bg-white px-5 py-4 transition-colors hover:border-brand-300">
                    <span>
                      <span className="title-sm block group-hover:text-brand-800">{t}</span>
                      <span className="mt-0.5 block text-small text-ink-500">{d}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
