import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Award, Lock, Scale, ShieldCheck } from "lucide-react";
import { awards, type Criterion } from "@ysb/core";
import { ButtonLink, cn, fmtDate } from "@ysb/ui";
import { Breadcrumbs, Heading, Section, daysUntil } from "@/components/site";

export const metadata: Metadata = { title: "Awards", description: "An annual national awards programme with published criteria and an independent jury." };

const PRINCIPLES = [
  [ShieldCheck, "Independent jury", "Jury members see only the nominations assigned to them and declare any conflict of interest before they score."],
  [Lock, "No silent changes", "Submitted scores are locked. Any administrative correction is recorded in the audit trail with a reason."],
  [Award, "Verified finalists", "Shortlisted ventures go through business verification before finalists are announced."],
] as const;

export default async function Awards() {
  const p = await awards.currentProgramme();
  if (!p)
    return (
      <Section tone="mist">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Awards" }]} />
        <h1 className="display-page max-w-[20ch]">The next awards programme will be announced here.</h1>
        <p className="mt-5 max-w-[40rem] text-lead text-ink-600">Categories, criteria and dates are published before nominations open. Join YSB to be notified.</p>
        <ButtonLink href="/register" size="lg" className="mt-8">
          Join YSB
        </ButtonLink>
      </Section>
    );

  const now = new Date();
  const open = awards.nominationsOpen(p);
  const notYet = now < p.nominationsOpenAt;
  const results = p.resultsPublishedAt ? await awards.publishedResults(p.id) : null;
  const timeline = ((p.timeline as { label: string; date: string }[] | null) ?? []).map((t) => ({ ...t, d: new Date(t.date) }));
  const current = timeline.reduce((acc, t, i) => (t.d <= now ? i : acc), -1);
  const criteria = ((p.categories[0]?.criteria as unknown as Criterion[]) ?? []) as Criterion[];
  const maxWeight = Math.max(1, ...criteria.map((c) => c.weight));
  const daysLeft = open ? daysUntil(p.nominationsCloseAt) : notYet ? daysUntil(p.nominationsOpenAt) : null;

  return (
    <>
      {/* Hero */}
      <section className="on-dark relative overflow-hidden bg-forest text-white">
        <div aria-hidden className="pointer-events-none absolute -top-40 right-[-12rem] hidden size-[38rem] rounded-full border border-white/[0.06] lg:block" />
        <div aria-hidden className="pointer-events-none absolute -top-16 right-[-4rem] hidden size-[22rem] rounded-full border border-mustard-300/20 lg:block" />
        <div className="relative container-page pt-8 pb-14 lg:pt-10 lg:pb-20">
          <Breadcrumbs dark items={[{ label: "Home", href: "/" }, { label: "Awards" }]} />
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="kicker mb-4 !text-mustard-300">YSB National Awards {p.year}</p>
              <h1 className="display-1 max-w-[16ch]">{p.title}</h1>
              <p className="mt-6 max-w-[40rem] text-lead text-white/75">{p.summary}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                {open && (
                  <ButtonLink href="/awards/nominate" variant="light" size="lg">
                    Submit a nomination
                  </ButtonLink>
                )}
                <ButtonLink href="#categories" variant="outline-light" size="lg">
                  See the categories
                </ButtonLink>
              </div>
            </div>
            <aside className="lg:col-span-4">
              <div className="rounded-[var(--radius-panel)] border border-white/15 bg-white/[0.04] p-6">
                <p className="flex items-center gap-2 text-small font-semibold">
                  <span className={cn("size-2 rounded-full", open ? "bg-mustard-300" : "bg-white/40")} aria-hidden />
                  {open ? "Nominations are open" : notYet ? "Nominations open soon" : "Nominations are closed"}
                </p>
                {daysLeft !== null && daysLeft >= 0 && (
                  <p className="mt-5 flex items-baseline gap-2">
                    <span className="numeral text-[3.5rem] leading-none">{daysLeft}</span>
                    <span className="text-small text-white/70">{daysLeft === 1 ? "day" : "days"} {open ? "left to nominate" : "until nominations open"}</span>
                  </p>
                )}
                <dl className="mt-6 space-y-3 border-t border-white/15 pt-5 text-small">
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">{open || !notYet ? "Closes" : "Opens"}</dt>
                    <dd className="font-medium">{fmtDate(open || !notYet ? p.nominationsCloseAt : p.nominationsOpenAt, { day: "numeric", month: "long", year: "numeric" })}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">Categories</dt>
                    <dd className="font-medium">{p.categories.length}</dd>
                  </div>
                  {timeline.length > 0 && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-white/60">Ceremony</dt>
                      <dd className="font-medium">{fmtDate(timeline[timeline.length - 1].d, { day: "numeric", month: "long", year: "numeric" })}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Timeline */}
      {timeline.length > 0 && (
        <Section tight labelledBy="tl-h">
          <h2 id="tl-h" className="title mb-8">
            Programme timeline
          </h2>
          <ol className="relative grid gap-6 md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:gap-4" style={{ "--n": timeline.length } as React.CSSProperties}>
            <span aria-hidden className="absolute top-[7px] right-0 left-0 hidden h-px bg-ink-200 md:block" />
            {current >= 0 && <span aria-hidden className="absolute top-[7px] left-0 hidden h-px bg-brand-600 md:block" style={{ width: `${Math.min(100, ((current + 0.5) / timeline.length) * 100)}%` }} />}
            {timeline.map((t, i) => {
              const state = i < current ? "done" : i === current ? "now" : "next";
              return (
                <li key={t.label} className="relative flex gap-4 md:block">
                  <span aria-hidden className={cn("relative z-10 mt-1 block size-[15px] shrink-0 rounded-full border-2 md:mt-0", state === "done" && "border-brand-600 bg-brand-600", state === "now" && "border-mustard-400 bg-white ring-4 ring-mustard-100", state === "next" && "border-ink-300 bg-white")} />
                  <div className="md:mt-5">
                    <p className={cn("text-meta font-semibold tracking-wide uppercase", state === "now" ? "text-mustard-600" : "text-ink-500")}>{state === "now" ? "Now" : fmtDate(t.d, { day: "numeric", month: "short" })}</p>
                    <p className="title-sm mt-1.5">{t.label}</p>
                    {state === "now" && <p className="mt-1 text-meta text-ink-500">{fmtDate(t.d)}</p>}
                  </div>
                  {state !== "now" && <span className="sr-only">{state === "done" ? "Completed" : "Upcoming"}</span>}
                </li>
              );
            })}
          </ol>
        </Section>
      )}

      {/* Results */}
      {results && results.length > 0 && (
        <Section tone="mist" labelledBy="res-h">
          <Heading id="res-h" eyebrow={`Announced ${fmtDate(p.resultsPublishedAt)}`} title={`${p.year} winners and finalists`} />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-ink-200 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((r) => (
              <li key={r.id} className="group relative bg-white p-6">
                <p className={cn("flex items-center gap-2 text-meta font-semibold tracking-wide uppercase", r.status === "WINNER" ? "text-mustard-600" : "text-ink-500")}>
                  <Award className="size-4" aria-hidden />
                  {r.status === "WINNER" ? "Winner" : "Finalist"}
                </p>
                <p className="mt-2 text-small text-ink-600">{r.category.name}</p>
                <Link href={`/startups/${r.business.slug}`} className="title mt-3 block after:absolute after:inset-0 group-hover:text-brand-800">
                  {r.business.name}
                </Link>
                {r.business.tagline && <p className="mt-1 text-small text-ink-600">{r.business.tagline}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Categories: an editorial index rather than a card grid */}
      <Section id="categories" tone={results?.length ? "paper" : "mist"} labelledBy="cat-h" className="scroll-mt-20">
        <Heading id="cat-h" layout="split" eyebrow="Categories" title={`${p.categories.length} categories for ${p.year}`} body="Each venture can be nominated once per category. Pick the categories where its work is strongest." />
        <ol className="mt-12 grid border-t border-ink-200 md:grid-cols-2 md:gap-x-12">
          {p.categories.map((c, i) => (
            <li key={c.id} className="group relative flex gap-5 border-b border-ink-200 py-6">
              <span className="numeral w-10 shrink-0 pt-0.5 text-[1.375rem] leading-none text-brand-700">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <h3 className="title">
                  {open ? (
                    <Link href={`/awards/nominate?category=${c.id}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
                      {c.name}
                    </Link>
                  ) : (
                    c.name
                  )}
                </h3>
                {c.description && <p className="mt-1.5 text-small text-ink-600">{c.description}</p>}
              </div>
              {open && <ArrowRight aria-hidden className="mt-1 size-5 shrink-0 text-ink-300 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />}
            </li>
          ))}
        </ol>
      </Section>

      {/* Criteria and fairness */}
      <Section id="criteria" labelledBy="crit-h" className="scroll-mt-20">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <Heading id="crit-h" eyebrow="How nominations are judged" title="Published criteria, scored the same way for everyone." />
            {criteria.length > 0 && (
              <>
                <p className="mt-6 text-body text-ink-600">At least two jury members score each criterion from 1 to 10. Scores are weighted as follows.</p>
                <ul className="mt-8 space-y-4">
                  {criteria.map((c) => (
                    <li key={c.key}>
                      <div className="flex items-baseline justify-between gap-4 text-small">
                        <span className="font-medium text-ink-900">{c.label}</span>
                        <span className="numeral text-ink-700">{c.weight}%</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist" role="presentation">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${(c.weight / maxWeight) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-panel)] bg-mist p-7 sm:p-8">
              <p className="flex items-center gap-2 text-small font-semibold">
                <Scale className="size-4 text-brand-700" aria-hidden /> Who can be nominated
              </p>
              <p className="mt-3 text-body text-ink-800">{p.eligibility}</p>
            </div>
            <ul className="mt-8 space-y-7">
              {PRINCIPLES.map(([I, t, b]) => (
                <li key={t} className="flex gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                    <I className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="title-sm">{t}</p>
                    <p className="mt-1 text-small text-ink-600">{b}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {open && (
        <Section tone="brand" tight>
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="display-3 max-w-[24ch]">Know a young venture that deserves to be seen?</h2>
              <p className="mt-3 text-body text-white/75">Founders nominate their own ventures. Nominations close {fmtDate(p.nominationsCloseAt, { day: "numeric", month: "long" })}.</p>
            </div>
            <ButtonLink href="/awards/nominate" variant="light" size="lg">
              Submit a nomination
            </ButtonLink>
          </div>
        </Section>
      )}
    </>
  );
}
