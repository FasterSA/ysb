import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Clock, Download, FileText, MapPin, Plus, Quote, Wifi } from "lucide-react";
import { prisma } from "@ysb/db";
import { EVENT_TYPE_LABEL, cms, content, directory, learning, settings, videoEmbedUrl, type SectionStyles } from "@ysb/core";
import { ButtonLink, Markdown, cn, fmtDate, fmtNum } from "@ysb/ui";
import { NewsletterForm } from "./newsletter-form";
import { ActionForm, FInput, FSelect, FTextarea, Submit } from "./form";
import { submitContact } from "@/app/actions/site";

import { mediaUrl } from "@/lib/media";
import { JsonLd } from "@/lib/seo";
import { DOT_PITCH, DOT_RADIUS, EXTREMES, MAP_HEIGHT, MAP_WIDTH, districtShapes } from "@/lib/bd-map";
import { getDistrictActivity, getMembersByDivision } from "@/lib/district-activity";
import { DistrictMap } from "./district-map";
import { DateStamp, FounderCard, MentorRow, StartupRow, StoryCard, seatsInfo } from "./cards";
import { Chip, Heading, MoreLink, Monogram, Portrait, Section, daysUntil, splitProgramme, type Tone } from "./site";

type D = Record<string, unknown>;
type SectionRow = { id: string; key: string; type: string; data: unknown; styles?: unknown };
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown, d: number) => (typeof v === "number" && v > 0 ? v : d);
const list = (v: unknown) => (Array.isArray(v) ? (v as D[]) : []);
const tz = "Asia/Dhaka";

/** Sections with a fixed surface. Everything else alternates paper / mist so pages keep a rhythm whatever order editors choose. */
const FIXED: Record<string, Tone> = { hero: "paper", pageHeader: "mist", stats: "forest", cta: "brand" };

/** Renders whitelisted CMS section types. Content and safe style tokens come from the database. */
export async function Sections({ sections }: { sections: SectionRow[] }) {
  const out = [];
  let alt = false;
  for (const sec of sections) {
    const st = (sec.styles ?? {}) as SectionStyles;
    const fixed = FIXED[sec.type];
    const overrideTone = st.surface && st.surface !== "auto" ? (st.surface as Tone) : undefined;
    const tone: Tone = overrideTone ?? fixed ?? (alt ? "mist" : "paper");
    const node = await renderSection(sec, tone);
    if (!node) continue;
    const visClass = cn(
      st.hideMobile && "hidden md:block",
      st.hideDesktop && "md:hidden",
      st.textAlign === "center" && "text-center",
      st.textAlign === "right" && "text-right",
      st.paddingY === "none" && "[&>section]:py-0",
      st.paddingY === "sm" && "[&>section]:py-8",
      st.paddingY === "lg" && "[&>section]:py-24",
    );
    const inlineStyle: React.CSSProperties = {};
    if (st.bgColor) inlineStyle.backgroundColor = st.bgColor;
    if (st.textColor) inlineStyle.color = st.textColor;
    out.push(
      <div key={sec.id} className={visClass || undefined} style={Object.keys(inlineStyle).length ? inlineStyle : undefined}>
        {node}
      </div>,
    );
    // After a fixed surface, the next flexible section starts on the contrasting neutral.
    alt = fixed ? fixed === "paper" : !alt;
  }
  return <>{out}</>;
}

async function renderSection(sec: SectionRow, tone: Tone): Promise<React.ReactNode> {
  const d = (sec.data ?? {}) as D;
  const hid = `sec-${sec.key}`;
  switch (sec.type) {
    case "hero":
      return <Hero d={d} />;

    case "pageHeader":
      return (
        <section className="border-b border-mist-200 bg-mist">
          <div className="container-page pt-14 pb-12 lg:pt-20 lg:pb-16">
            {s(d.eyebrow) && <p className="kicker mb-4">{s(d.eyebrow)}</p>}
            <h1 className="display-page max-w-[20ch]">{s(d.title)}</h1>
            {s(d.body) && <p className="mt-5 max-w-[42rem] text-lead text-ink-600">{s(d.body)}</p>}
          </div>
        </section>
      );

    case "about":
      return (
        <Section tone={tone} labelledBy={hid}>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              {s(d.eyebrow) && <p className="kicker mb-3">{s(d.eyebrow)}</p>}
              <h2 id={hid} className="display-2 max-w-[16ch]">
                {s(d.title)}
              </h2>
              {s(d.ctaLabel) && s(d.ctaHref) && (
                <ButtonLink href={s(d.ctaHref)} variant="outline" size="lg" className="mt-8 hidden lg:inline-flex">
                  {s(d.ctaLabel)}
                </ButtonLink>
              )}
            </div>
            <div className="lg:col-span-7">
              {s(d.body) && <Markdown source={s(d.body)} className="prose-ysb text-lead [&>p]:leading-[1.6] [&>p]:text-ink-800 [&>p:first-child]:mt-0" />}
              {(s(d.mission) || s(d.vision)) && (
                <dl className="mt-10 grid gap-8 border-t border-ink-200 pt-8 sm:grid-cols-2">
                  {s(d.mission) && (
                    <div>
                      <dt className="title-sm">Mission</dt>
                      <dd className="mt-2 text-body text-ink-600">{s(d.mission)}</dd>
                    </div>
                  )}
                  {s(d.vision) && (
                    <div>
                      <dt className="title-sm">Vision</dt>
                      <dd className="mt-2 text-body text-ink-600">{s(d.vision)}</dd>
                    </div>
                  )}
                </dl>
              )}
              {s(d.ctaLabel) && s(d.ctaHref) && (
                <ButtonLink href={s(d.ctaHref)} variant="outline" size="lg" className="mt-10 lg:hidden">
                  {s(d.ctaLabel)}
                </ButtonLink>
              )}
            </div>
          </div>
        </Section>
      );

    case "richText":
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
            {s(d.title) && (
              <h2 id={hid} className="display-3 lg:col-span-4">
                {s(d.title)}
              </h2>
            )}
            <Markdown source={s(d.body)} className={cn("prose-ysb max-w-[42rem] text-body [&>p:first-child]:mt-0", s(d.title) ? "lg:col-span-8" : "lg:col-span-9")} />
          </div>
        </Section>
      );

    case "missionVision":
      return (
        <Section tone={tone}>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-[var(--radius-panel)] border border-ink-200 bg-white p-8 lg:p-10">
              <p className="kicker">Mission</p>
              <p className="statement mt-4">{s(d.mission)}</p>
            </div>
            <div className="on-dark rounded-[var(--radius-panel)] bg-forest p-8 text-white lg:p-10">
              <p className="kicker !text-brand-200">Vision</p>
              <p className="statement mt-4">{s(d.vision)}</p>
            </div>
          </div>
        </Section>
      );

    case "list":
      return (
        <Section tone={tone} labelledBy={hid}>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
            </div>
            <ol className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
              {list(d.items).map((it, i) => (
                <li key={i} className="flex gap-4 border-t border-ink-200 py-5">
                  <span className="numeral w-6 shrink-0 text-small text-brand-700">{i + 1}</span>
                  <span className="text-body text-ink-800">{s(it.text)}</span>
                </li>
              ))}
            </ol>
          </div>
        </Section>
      );

    case "ecosystem": {
      const items = list(d.items);
      if (!items.length) return null;
      return (
        <Section tone={tone} labelledBy={hid}>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
              </div>
            </div>
            <ul className="border-t border-ink-200 lg:col-span-8">
              {items.map((it, i) => {
                const inner = (
                  <>
                    <span className="display-3 transition-colors group-hover:text-brand-800">{s(it.title)}</span>
                    <span className="text-body text-ink-600">{s(it.body)}</span>
                    {s(it.href) && <ArrowRight className="hidden size-5 text-ink-400 transition-[transform,color] duration-200 group-hover:translate-x-1 group-hover:text-brand-700 sm:block" aria-hidden />}
                  </>
                );
                const cls = "grid gap-2 py-6 sm:grid-cols-[minmax(0,14rem)_1fr_1.5rem] sm:items-baseline sm:gap-8";
                return (
                  <li key={i} className="border-b border-ink-200">
                    {s(it.href) ? (
                      <Link href={s(it.href)} className={cn("group", cls)}>
                        {inner}
                      </Link>
                    ) : (
                      <div className={cls}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Section>
      );
    }

    case "stats": {
      const [st, privacy] = await Promise.all([directory.liveStats(), settings.getSetting("privacy")]);
      const memberMetric = (k: string) => k === "members" || k === "districts";
      const metrics = list(d.metrics)
        .filter((m) => privacy.showMemberCounts || !memberMetric(s(m.metric))) // Settings → Privacy → "Show live member counts"
        .map((m) => ({ label: s(m.label), value: st[s(m.metric) as keyof typeof st] ?? 0 }))
        .filter((m) => m.value > 0); // show only what the database can back up
      const divisions = d.divisionChart && privacy.showMemberCounts ? (await getMembersByDivision()).filter((x) => x.members > 0).sort((a, b) => b.members - a.members) : [];
      if (!metrics.length && !divisions.length) return null;
      const max = Math.max(1, ...divisions.map((x) => x.members));
      return (
        <Section tone="forest" labelledBy={hid}>
          <Heading id={hid} layout="split" dark eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          {metrics.length > 0 && (
            <dl className={cn("mt-14 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-white/15 pt-10 sm:grid-cols-3", metrics.length > 4 ? "lg:grid-cols-6" : "lg:grid-cols-4")}>
              {metrics.map((m, i) => (
                <div key={i} className="flex flex-col-reverse">
                  <dt className="mt-3 text-small text-white/70">{m.label}</dt>
                  <dd className="numeral text-[2.75rem] leading-none sm:text-[3.25rem]">{fmtNum(m.value)}</dd>
                </div>
              ))}
            </dl>
          )}
          {divisions.length > 0 && (
            <div className="mt-16 grid grid-cols-1 gap-8 border-t border-white/15 pt-10 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-4">
                <h3 className="title">Active members by division</h3>
                <p className="mt-2 max-w-sm text-small text-white/65">Counted from the district members choose when they register. Members who haven&apos;t chosen one aren&apos;t included.</p>
              </div>
              <ul className="space-y-3.5 lg:col-span-8" aria-label="Active members by division">
                {divisions.map((x) => (
                  <li key={x.id} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-4 text-small sm:grid-cols-[8rem_1fr_3.5rem]">
                    <span className="text-white/85">{x.name}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-white/10" aria-hidden>
                      <span className="block h-full rounded-full bg-brand-300" style={{ width: `${Math.max(3, (x.members / max) * 100)}%` }} />
                    </span>
                    <span className="numeral text-right text-white">{fmtNum(x.members)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>
      );
    }

    case "featuredFounders": {
      const items = await prisma.profile.findMany({
        where: { isMinor: false, showInDirectory: true, visibility: "PUBLIC", user: { status: "ACTIVE", founder: { is: { featured: true } } } },
        take: n(d.limit, 4),
        orderBy: { updatedAt: "desc" },
        select: { slug: true, fullName: true, headline: true, photoKey: true, verificationStatus: true, skills: true, district: { select: { name: true, division: { select: { name: true } } } }, user: { select: { founder: true } } },
      });
      if (!items.length) return null;
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} action={<MoreLink href="/founders">Browse all founders</MoreLink>} />
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {items.map((f) => (
              <FounderCard key={f.slug} f={f} />
            ))}
          </div>
        </Section>
      );
    }

    case "featuredStartups": {
      const items = await prisma.business.findMany({ where: { featured: true, deletedAt: null, isPublished: true, suspendedAt: null, verificationStatus: "VERIFIED" }, take: n(d.limit, 4), include: { category: true, district: true } });
      if (!items.length) return null;
      return (
        <Section tone={tone} labelledBy={hid}>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/startups" size="lg">
                  Explore the directory
                </ButtonLink>
                <ButtonLink href="/dashboard/businesses/new" size="lg" variant="outline">
                  Register your startup
                </ButtonLink>
              </div>
            </div>
            <ul className="divide-y divide-ink-200 border-y border-ink-200 lg:col-span-7">
              {items.map((b) => (
                <StartupRow key={b.slug} b={b} />
              ))}
            </ul>
          </div>
        </Section>
      );
    }

    case "featuredClubs": {
      const [clubs, institutions, activeClubs] = await Promise.all([
        prisma.club.findMany({ where: { status: "ACTIVE" }, take: n(d.limit, 6), orderBy: { createdAt: "asc" }, include: { institution: { include: { district: { include: { division: true } } } }, _count: { select: { members: { where: { status: "APPROVED" } } } } } }),
        prisma.institution.count(),
        prisma.club.count({ where: { status: "ACTIVE" } }),
      ]);
      return (
        <Section tone={tone} labelledBy={hid}>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
            <div className="lg:col-span-5">
              <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
              {(activeClubs > 0 || institutions > 0) && (
                <dl className="mt-8 flex gap-10">
                  {activeClubs > 0 && (
                    <div className="flex flex-col-reverse">
                      <dt className="mt-1 text-small text-ink-600">Active clubs</dt>
                      <dd className="numeral text-[2.25rem] leading-none">{fmtNum(activeClubs)}</dd>
                    </div>
                  )}
                  {institutions > 0 && (
                    <div className="flex flex-col-reverse">
                      <dt className="mt-1 text-small text-ink-600">Institutions listed</dt>
                      <dd className="numeral text-[2.25rem] leading-none">{fmtNum(institutions)}</dd>
                    </div>
                  )}
                </dl>
              )}
              <div className="mt-8 flex flex-wrap gap-3">
                {s(d.ctaLabel) && (
                  <ButtonLink href={s(d.ctaHref) || "/campus/apply"} size="lg">
                    {s(d.ctaLabel)}
                  </ButtonLink>
                )}
                <ButtonLink href="/campus" variant="outline" size="lg">
                  Browse institutions
                </ButtonLink>
              </div>
            </div>
            {clubs.length > 0 && (
              <div className="rounded-[var(--radius-panel)] border border-ink-200 bg-white lg:col-span-7">
                <p className="flex items-center justify-between border-b border-ink-200 px-6 py-4 text-small">
                  <span className="font-semibold">Active campus clubs</span>
                  <span className="text-ink-500">Members</span>
                </p>
                <ul className="divide-y divide-ink-100">
                  {clubs.map((c) => (
                    <li key={c.id} className="group relative flex items-center gap-4 px-6 py-4">
                      <Monogram name={c.institution.name} className="size-11 shrink-0" rounded="rounded-lg" textClass="text-base" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/campus/${c.institution.slug}`} className="title-sm after:absolute after:inset-0 group-hover:text-brand-800">
                          {c.name}
                        </Link>
                        <p className="truncate text-small text-ink-500">
                          {c.institution.name}, {c.institution.district.name}
                        </p>
                      </div>
                      {c._count.members > 0 ? <span className="numeral shrink-0 text-lg tabular-nums">{c._count.members}</span> : <span className="shrink-0 text-meta text-ink-500">New</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>
      );
    }

    case "programmes": {
      const items = await content.listProgrammes(n(d.limit, 8));
      if (!items.length) return null;
      if (s(d.layout) === "overview")
        return (
          <Section tone={tone} labelledBy={hid}>
            <Heading id={hid} layout="split" eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} action={<MoreLink href="/programs">How the programs work</MoreLink>} />
            <ul className="mt-12 grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-ink-200 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((p) => {
                const t = splitProgramme(p.title);
                return (
                  <li key={p.id} className="group relative flex flex-col bg-white p-6 transition-colors duration-200 hover:bg-brand-50/60 lg:p-7">
                    {t.prefix && <p className="text-meta font-semibold text-ink-400">{t.prefix}</p>}
                    <h3 className="display-3 mt-0.5 group-hover:text-brand-800">
                      {p.ctaHref ? (
                        <Link href={p.ctaHref} className="after:absolute after:inset-0">
                          {t.name}
                        </Link>
                      ) : (
                        t.name
                      )}
                    </h3>
                    <p className="mt-3 text-small text-ink-600">{p.summary}</p>
                    {p.ctaLabel && p.ctaHref && (
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-small font-semibold text-brand-700">
                        {p.ctaLabel}
                        <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        );
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          {s(d.title) && <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} className="mb-12" />}
          <ul className="divide-y divide-ink-200 border-y border-ink-200">
            {items.map((p) => {
              const t = splitProgramme(p.title);
              return (
                <li key={p.id} id={p.slug} className="grid grid-cols-1 scroll-mt-28 gap-5 py-10 lg:grid-cols-12 lg:gap-10 lg:py-12">
                  <div className="lg:col-span-4">
                    {t.prefix && <p className="text-small font-semibold text-ink-400">{t.prefix}</p>}
                    <h2 className="display-2">{t.name}</h2>
                  </div>
                  <div className="lg:col-span-5">
                    <p className="text-lead text-ink-800">{p.summary}</p>
                    {p.body && <Markdown source={p.body} className="prose-ysb text-body [&>p]:text-ink-600" />}
                  </div>
                  <div className="lg:col-span-3 lg:text-right">
                    {p.ctaHref && (
                      <ButtonLink href={p.ctaHref} variant="outline">
                        {p.ctaLabel ?? "Learn more"}
                      </ButtonLink>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      );
    }

    case "upcomingEvents": {
      const events = await prisma.event.findMany({
        where: { status: "PUBLISHED", deletedAt: null, startsAt: { gte: new Date() } },
        orderBy: [{ featured: "desc" }, { startsAt: "asc" }],
        take: n(d.limit, 4),
        include: { district: true, _count: { select: { registrations: { where: { status: "CONFIRMED" } } } } },
      });
      if (!events.length) return null;
      const [lead, ...rest] = events;
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} action={<MoreLink href="/events">All events</MoreLink>} />
          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <FeaturedEvent e={lead} tone={tone} className={rest.length ? "lg:col-span-7" : "lg:col-span-12"} />
            {rest.length > 0 && (
              <ul className="divide-y divide-ink-200 border-y border-ink-200 lg:col-span-5">
                {rest.map((e) => {
                  const seats = seatsInfo(e);
                  return (
                    <li key={e.slug} className="group relative flex gap-4 py-5">
                      <DateStamp d={e.startsAt} />
                      <div className="min-w-0 flex-1">
                        <p className="text-meta font-medium text-brand-700">{EVENT_TYPE_LABEL[e.type as keyof typeof EVENT_TYPE_LABEL] ?? e.type}</p>
                        <h3 className="title-sm mt-0.5">
                          <Link href={`/events/${e.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
                            {e.title}
                          </Link>
                        </h3>
                        <p className="mt-1 truncate text-meta text-ink-500">
                          {e.mode === "ONLINE" ? "Online" : (e.district?.name ?? e.venue)}
                          {seats ? `, ${seats.label.toLowerCase()}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Section>
      );
    }

    case "mentorshipLearning": {
      const now = new Date();
      const [mentors, opps, courses] = await Promise.all([
        prisma.mentor.findMany({ where: { approvalStatus: "APPROVED", featured: true, user: { status: "ACTIVE" } }, take: n(d.limit, 3), include: { user: { select: { profile: { select: { fullName: true, slug: true, photoKey: true, district: { select: { name: true } } } } } } } }),
        prisma.opportunity.findMany({ where: { status: "PUBLISHED", deletedAt: null, OR: [{ deadline: null }, { deadline: { gte: now } }] }, orderBy: [{ featured: "desc" }, { deadline: "asc" }], take: 4 }),
        learning.listCourses({}),
      ]);
      const ms = mentors.filter((m) => m.user.profile);
      if (!ms.length && !opps.length && !courses.length) return null;
      const panel = tone === "mist" ? "bg-white" : "bg-mist";
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} layout="split" eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
            {(ms.length > 0 || courses.length > 0) && (
              <div className={cn("space-y-12", opps.length ? "lg:col-span-7" : "lg:col-span-12")}>
                {ms.length > 0 && (
                  <div>
                    <div className="flex items-baseline justify-between gap-4 border-b border-ink-200 pb-4">
                      <h3 className="title">Mentors</h3>
                      <MoreLink href="/mentors">Find a mentor</MoreLink>
                    </div>
                    <ul className="divide-y divide-ink-200">
                      {ms.map((m) => (
                        <MentorRow key={m.id} m={m} />
                      ))}
                    </ul>
                    <p className="mt-2 text-small text-ink-500">
                      Have experience to share?{" "}
                      <Link href="/register?as=mentor" className="font-medium text-brand-700 link-underline">
                        Become a mentor
                      </Link>
                    </p>
                  </div>
                )}
                {courses.length > 0 && (
                  <div>
                    <div className="flex items-baseline justify-between gap-4 border-b border-ink-200 pb-4">
                      <h3 className="title">From the Learning Hub</h3>
                      <MoreLink href="/learn">Open the Learning Hub</MoreLink>
                    </div>
                    <ul className="grid gap-x-8 sm:grid-cols-3">
                      {courses.slice(0, 3).map((c) => (
                        <li key={c.id} className="group relative border-b border-ink-200 py-4 sm:border-0">
                          <p className="text-meta text-ink-500">
                            {c.format}, {c.durationMin} min
                          </p>
                          <Link href={`/learn/${c.slug}`} className="title-sm mt-1 block after:absolute after:inset-0 group-hover:text-brand-800">
                            {c.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {opps.length > 0 && (
              <div className={cn("rounded-[var(--radius-panel)] p-6 sm:p-8 lg:self-start", panel, ms.length || courses.length ? "lg:col-span-5" : "lg:col-span-12")}>
                <h3 className="title">Open opportunities</h3>
                <ul className="mt-4 divide-y divide-ink-200">
                  {opps.map((o) => {
                    const left = daysUntil(o.deadline);
                    return (
                      <li key={o.id} className="group relative py-4">
                        <p className="flex flex-wrap items-center gap-2 text-meta text-ink-500">
                          <Chip tone={o.type === "Competition" ? "mustard" : "brand"}>{o.type}</Chip>
                          {o.deadline ? (
                            <span className={cn(left !== null && left <= 14 && "font-medium text-signal")}>
                              Closes {fmtDate(o.deadline, { day: "numeric", month: "short" })}
                              {left !== null && left <= 30 ? ` (${left === 1 ? "1 day" : `${left} days`} left)` : ""}
                            </span>
                          ) : (
                            <span>Rolling deadline</span>
                          )}
                        </p>
                        <Link href={`/opportunities/${o.slug}`} className="title-sm mt-2 block after:absolute after:inset-0 group-hover:text-brand-800">
                          {o.title}
                        </Link>
                        <p className="mt-0.5 text-meta text-ink-500">{o.organiser}</p>
                      </li>
                    );
                  })}
                </ul>
                <MoreLink href="/opportunities" className="mt-3">
                  All opportunities
                </MoreLink>
              </div>
            )}
          </div>
        </Section>
      );
    }

    case "latestStories": {
      const lim = n(d.limit, 3);
      const [stories, news] = await Promise.all([content.listStories({ take: lim }), content.listNews({ take: 4 })]);
      if (!stories.length && !news.length) return null;
      const [lead, ...more] = stories;
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} action={<MoreLink href="/stories">All stories</MoreLink>} />
          <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
            {lead && (
              <div className="lg:col-span-7">
                {lead.coverKey ? (
                  <StoryCard s={lead} href={`/stories/${lead.slug}`} size="lg" />
                ) : (
                  <LeadStory s={lead} tone={tone} />
                )}
              </div>
            )}
            <div className={cn("space-y-10", lead ? "lg:col-span-5" : "lg:col-span-12")}>
              {more.length > 0 && (
                <div className="space-y-8">
                  {more.map((st) => (
                    <div key={st.id} className="border-t border-ink-200 pt-6 first:border-0 first:pt-0">
                      <StoryCard s={st} href={`/stories/${st.slug}`} size="md" hideCover />
                    </div>
                  ))}
                </div>
              )}
              {news.length > 0 && (
                <div>
                  <h3 className="title-sm">Latest news</h3>
                  <ul className="mt-3 divide-y divide-ink-200 border-y border-ink-200">
                    {news.map((x) => (
                      <li key={x.id} className="group relative flex gap-4 py-3.5">
                        <time dateTime={x.publishedAt?.toISOString()} className="w-16 shrink-0 pt-0.5 text-meta text-ink-500">
                          {x.publishedAt?.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz })}
                        </time>
                        <Link href={`/news/${x.slug}`} className="text-small font-medium after:absolute after:inset-0 group-hover:text-brand-800">
                          {x.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <MoreLink href="/news" className="mt-3">
                    All news
                  </MoreLink>
                </div>
              )}
            </div>
          </div>
        </Section>
      );
    }

    case "partners": {
      const items = s(d.source) === "module" ? (await cms.publishedPartners()).map((p) => ({ name: p.name, logoKey: p.logoKey ?? "", href: p.website ?? "" }) as D) : list(d.items);
      if (!items.length) return null;
      return (
        <Section tone={tone} labelledBy={hid} tight>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          <ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-ink-200 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((p, i) => {
              const logo = mediaUrl(s(p.logoKey));
              const inner = logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt={s(p.name)} loading="lazy" className="mx-auto h-10 max-w-[80%] object-contain grayscale transition duration-200 hover:grayscale-0" />
              ) : (
                <span className="title-sm text-ink-700">{s(p.name)}</span>
              );
              return (
                <li key={i} className="flex min-h-24 items-center justify-center bg-white p-5 text-center">
                  {s(p.href) ? (
                    <a href={s(p.href)} target="_blank" rel="noopener noreferrer">
                      {inner}
                    </a>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      );
    }

    case "steps": {
      const items = list(d.items);
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {items.map((it, i) => (
              <li key={i} className="relative">
                <span className="numeral flex size-11 items-center justify-center rounded-full bg-brand-600 text-lg text-white">{i + 1}</span>
                {i < items.length - 1 && <span aria-hidden className="absolute top-[22px] right-[-2rem] left-16 hidden h-px bg-ink-300 md:block" />}
                <h3 className="title mt-5">{s(it.title)}</h3>
                <p className="mt-2 max-w-xs text-small text-ink-600">{s(it.body)}</p>
              </li>
            ))}
          </ol>
        </Section>
      );
    }

    case "faq": {
      const fromModule = s(d.source) === "module";
      const items = fromModule ? (await cms.publishedFaqs(s(d.category) || undefined)).map((f) => ({ q: f.question, a: f.answer }) as D) : list(d.items).filter((it) => s(it.q));
      if (!items.length) return null;
      const short = !fromModule && items.every((it) => s(it.a).length < 160);
      const answer = (a: string) => (fromModule ? <Markdown source={a} className="prose-ysb max-w-[40rem] text-body [&>p:first-child]:mt-0" /> : a);
      return (
        <Section tone={tone} labelledBy={hid}>
          <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((it) => ({ "@type": "Question", name: s(it.q), acceptedAnswer: { "@type": "Answer", text: s(it.a) } })) }} />
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
            </div>
            {short ? (
              <dl className="divide-y divide-ink-200 border-y border-ink-200 lg:col-span-8">
                {items.map((it, i) => (
                  <div key={i} className="grid gap-1 py-5 sm:grid-cols-[13rem_1fr] sm:gap-8">
                    <dt className="title-sm">{s(it.q)}</dt>
                    <dd className="text-body text-ink-600">{answer(s(it.a))}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="divide-y divide-ink-200 border-y border-ink-200 lg:col-span-8">
                {items.map((it, i) => (
                  <details key={i} className="group">
                    <summary className="title-sm flex cursor-pointer list-none items-center justify-between gap-6 py-5 hover:text-brand-800 [&::-webkit-details-marker]:hidden">
                      {s(it.q)}
                      <Plus className="size-5 shrink-0 text-ink-400 transition-transform duration-200 group-open:rotate-45" aria-hidden />
                    </summary>
                    <div className="max-w-[40rem] pb-6 text-body text-ink-600">{answer(s(it.a))}</div>
                  </details>
                ))}
              </div>
            )}
          </div>
        </Section>
      );
    }

    case "media": {
      const kind = s(d.kind) || "image";
      const caption = s(d.caption);
      let body: React.ReactNode = null;
      if (kind === "video") {
        const src = videoEmbedUrl(s(d.videoUrl));
        if (!src) return null;
        body = (
          <figure>
            <div className="relative aspect-video overflow-hidden rounded-[var(--radius-panel)] bg-ink-900">
              <iframe src={src} title={s(d.title) || caption || "Video"} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="absolute inset-0 size-full" />
            </div>
            {caption && <figcaption className="mt-3 text-small text-ink-500">{caption}</figcaption>}
          </figure>
        );
      } else if (kind === "document") {
        const doc = s(d.documentKey) ? await prisma.mediaAsset.findUnique({ where: { key: s(d.documentKey) } }) : null;
        if (!doc) return null;
        body = (
          <div className="flex flex-col gap-5 rounded-[var(--radius-panel)] border border-ink-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
            <span className="grid size-14 shrink-0 place-items-center rounded-[var(--radius-card)] bg-mist text-brand-700">
              <FileText className="size-6" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="title-sm">{doc.alt || doc.fileName}</p>
              <p className="mt-1 text-small text-ink-500">
                PDF · {doc.sizeBytes > 1048576 ? `${(doc.sizeBytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(doc.sizeBytes / 1024))} KB`}
                {caption ? ` · ${caption}` : ""}
              </p>
            </div>
            <a href={mediaUrl(doc.key)!} download className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-700">
              <Download className="size-4" aria-hidden /> {s(d.documentLabel) || "Download"}
            </a>
          </div>
        );
      } else {
        const src = mediaUrl(s(d.imageKey));
        if (!src) return null;
        const meta = await prisma.mediaAsset.findUnique({ where: { key: s(d.imageKey) }, select: { width: true, height: true, alt: true, caption: true } });
        body = (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={s(d.imageAlt) || meta?.alt || ""} width={meta?.width ?? undefined} height={meta?.height ?? undefined} loading="lazy" decoding="async" className="h-auto w-full rounded-[var(--radius-panel)] bg-mist object-cover" />
            {(caption || meta?.caption) && <figcaption className="mt-3 text-small text-ink-500">{caption || meta?.caption}</figcaption>}
          </figure>
        );
      }
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined} tight>
          {(s(d.title) || s(d.eyebrow)) && <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} className="mb-10" />}
          <div className={kind === "document" ? "max-w-3xl" : "mx-auto max-w-5xl"}>{body}</div>
        </Section>
      );
    }

    case "gallery": {
      const photos = await cms.galleryMedia(s(d.category) || undefined, n(d.limit, 12));
      if (!photos.length) return null;
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {photos.map((ph, i) => (
              <li key={ph.id} className={cn(i === 0 && photos.length > 4 && "col-span-2 row-span-2")}>
                <figure className="group h-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(ph.key)!} alt={ph.alt ?? ""} width={ph.width ?? undefined} height={ph.height ?? undefined} loading="lazy" decoding="async" className={cn("w-full rounded-[var(--radius-card)] bg-mist object-cover", i === 0 && photos.length > 4 ? "aspect-square h-full" : "aspect-[4/3]")} />
                  {ph.caption && <figcaption className="mt-2 text-meta text-ink-500">{ph.caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      );
    }

    case "testimonials": {
      const items = await cms.publishedTestimonials(n(d.limit, 3));
      if (!items.length) return null;
      const [lead, ...rest] = items;
      const person = (t: (typeof items)[number], size: string) => (
        <figcaption className="mt-6 flex items-center gap-3">
          <Portrait name={t.name} src={mediaUrl(t.photoKey)} className={cn(size, "shrink-0")} rounded="rounded-full" textClass="text-base" />
          <span>
            <span className="block font-semibold text-ink-900">{t.name}</span>
            {(t.role || t.organisation) && <span className="block text-small text-ink-600">{[t.role, t.organisation].filter(Boolean).join(", ")}</span>}
          </span>
        </figcaption>
      );
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <figure className={cn(rest.length ? "lg:col-span-7" : "lg:col-span-9")}>
              <Quote className="size-8 text-brand-300" aria-hidden />
              <blockquote className="statement mt-4 text-ink-900">{lead.quote}</blockquote>
              {person(lead, "size-12")}
            </figure>
            {rest.length > 0 && (
              <div className="space-y-8 border-t border-ink-200 pt-8 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                {rest.map((t) => (
                  <figure key={t.id}>
                    <blockquote className="text-body text-ink-800">“{t.quote}”</blockquote>
                    {person(t, "size-10")}
                  </figure>
                ))}
              </div>
            )}
          </div>
        </Section>
      );
    }

    case "block": {
      const b = s(d.blockId) ? await cms.getBlock(s(d.blockId)) : null;
      if (!b || b.type === "block") return null;
      return renderSection({ ...sec, type: b.type, data: b.data }, tone);
    }

    case "team": {
      const g = (["TEAM", "ADVISORY", "GOVERNANCE"].includes(s(d.group)) ? s(d.group) : "TEAM") as "TEAM";
      const people = await content.getTeam(g);
      return (
        <Section tone={tone} labelledBy={hid}>
          <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} />
          {people.length ? (
            <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {people.map((p) => {
                const tba = p.name === "To be announced";
                return (
                  <li key={p.id} className="flex items-start gap-4 border-t border-ink-200 pt-6">
                    {tba ? <span aria-hidden className="size-14 shrink-0 rounded-full border border-dashed border-ink-300" /> : <Portrait name={p.name} src={mediaUrl(p.photoKey)} className="size-14 shrink-0" rounded="rounded-full" textClass="text-lg" />}
                    <div className="min-w-0">
                      <p className="title-sm">{tba ? p.role : p.name}</p>
                      <p className="mt-0.5 text-small text-ink-500">{tba ? "Appointment to be announced" : p.role}</p>
                      {p.bio && <p className="mt-2 text-small text-ink-700">{p.bio}</p>}
                      {p.linkedin && (
                        <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-meta font-medium text-brand-700 link-underline">
                          LinkedIn
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-6 text-body text-ink-500">To be announced.</p>
          )}
        </Section>
      );
    }

    case "cta": {
      const paths = list(d.paths).filter((p) => s(p.title));
      return (
        <Section tone="brand" labelledBy={hid}>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              {s(d.eyebrow) && <p className="kicker mb-3 !text-brand-200">{s(d.eyebrow)}</p>}
              <h2 id={hid} className="display-2 max-w-[18ch]">
                {s(d.title)}
              </h2>
              {s(d.body) && <p className="mt-4 max-w-[36rem] text-lead text-white/80">{s(d.body)}</p>}
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
              {s(d.primaryHref) && (
                <ButtonLink href={s(d.primaryHref)} size="lg" variant="light">
                  {s(d.primaryLabel)}
                </ButtonLink>
              )}
              {s(d.secondaryHref) && (
                <ButtonLink href={s(d.secondaryHref)} size="lg" variant="outline-light">
                  {s(d.secondaryLabel)}
                </ButtonLink>
              )}
            </div>
          </div>
          {paths.length > 0 && (
            <ul className={cn("mt-14 grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-white/15 bg-white/15 sm:grid-cols-2", paths.length >= 5 ? "lg:grid-cols-5" : paths.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
              {paths.map((p, i) => (
                <li key={i} className="group relative flex flex-col bg-brand-700 p-6 transition-colors duration-200 hover:bg-brand-800">
                  <h3 className="title">{s(p.title)}</h3>
                  {s(p.body) && <p className="mt-2 text-small text-white/75">{s(p.body)}</p>}
                  {s(p.href) && (
                    <Link href={s(p.href)} className="mt-auto inline-flex items-center gap-1.5 pt-6 text-small font-semibold after:absolute after:inset-0">
                      {s(p.linkLabel) || "Get started"}
                      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
      );
    }

    case "columns": {
      const items = list(d.items).filter((c) => s(c.title) || s(c.body));
      if (!items.length) return null;
      const cols = s(d.columns) === "3" ? "md:grid-cols-3" : "md:grid-cols-2";
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          {s(d.title) && <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} className="mb-10" />}
          <div className={cn("grid gap-8", cols)}>
            {items.map((c, i) => (
              <div key={i} className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-6">
                {s(c.badge) && <p className="kicker mb-2">{s(c.badge)}</p>}
                {s(c.title) && <h3 className="title">{s(c.title)}</h3>}
                {s(c.body) && <p className="mt-2 text-body text-ink-600">{s(c.body)}</p>}
                {s(c.href) && (
                  <Link href={s(c.href)} className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-brand-700 hover:text-brand-800">
                    {s(c.linkLabel) || "Learn more"} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </Section>
      );
    }

    case "cards": {
      const items = list(d.items).filter((c) => s(c.title) || s(c.body));
      if (!items.length) return null;
      const cols = s(d.columns) === "4" ? "sm:grid-cols-2 lg:grid-cols-4" : s(d.columns) === "2" ? "md:grid-cols-2" : "md:grid-cols-3";
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          {s(d.title) && <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} className="mb-10" />}
          <div className={cn("grid gap-6", cols)}>
            {items.map((c, i) => {
              const img = mediaUrl(s(c.imageKey));
              return (
                <article key={i} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-white">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={s(c.title)} className="aspect-[16/10] w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    {s(c.badge) && <Chip tone="brand" className="mb-3 w-fit">{s(c.badge)}</Chip>}
                    {s(c.title) && <h3 className="title">{s(c.title)}</h3>}
                    {s(c.body) && <p className="mt-2 flex-1 text-small text-ink-600">{s(c.body)}</p>}
                    {s(c.href) && (
                      <Link href={s(c.href)} className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-brand-700">
                        {s(c.linkLabel) || "Explore"} <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </Section>
      );
    }

    case "buttonRow": {
      const items = list(d.items).filter((b) => s(b.label) && s(b.href));
      if (!items.length) return null;
      const align = s(d.align) === "center" ? "justify-center text-center" : s(d.align) === "right" ? "justify-end text-right" : "justify-start";
      return (
        <Section tone={tone}>
          {s(d.title) && <h2 className={cn("display-3 mb-5", s(d.align) === "center" && "text-center", s(d.align) === "right" && "text-right")}>{s(d.title)}</h2>}
          <div className={cn("flex flex-wrap gap-3", align)}>
            {items.map((b, i) => (
              <ButtonLink key={i} href={s(b.href)} variant={(s(b.variant) as "primary" | "outline" | "navy") || "primary"} size="lg">
                {s(b.label)}
              </ButtonLink>
            ))}
          </div>
        </Section>
      );
    }

    case "newsletter":
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          <div className="mx-auto max-w-2xl rounded-[var(--radius-panel)] border border-ink-200 bg-white p-8 text-center sm:p-10">
            {s(d.eyebrow) && <p className="kicker mb-2">{s(d.eyebrow)}</p>}
            <h2 id={hid} className="display-3">{s(d.title) || "Stay updated"}</h2>
            {s(d.body) && <p className="mt-3 text-body text-ink-600">{s(d.body)}</p>}
            <div className="mx-auto mt-6 max-w-md text-left">
              <NewsletterForm source={`page:${sec.key}`} buttonLabel={s(d.buttonLabel) || "Subscribe"} placeholder={s(d.placeholder) || "Enter your email"} />
            </div>
          </div>
        </Section>
      );

    case "contactForm":
      return (
        <Section tone={tone} labelledBy={s(d.title) ? hid : undefined}>
          <div className="mx-auto max-w-2xl">
            {s(d.title) && <Heading id={hid} eyebrow={s(d.eyebrow)} title={s(d.title)} body={s(d.body)} className="mb-8" />}
            <div className="rounded-[var(--radius-panel)] border border-ink-200 bg-white p-6 sm:p-8">
              <ActionForm action={submitContact} className="space-y-4" onSuccessReset>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
                <FSelect
                  name="type"
                  label="Topic"
                  defaultValue={s(d.defaultType) || "GENERAL"}
                  options={[
                    { value: "GENERAL", label: "General inquiry" },
                    { value: "PARTNERSHIP", label: "Partnership" },
                    { value: "CAMPUS_CLUB", label: "Campus club" },
                    { value: "MEDIA", label: "Media" },
                    { value: "MEMBER_SUPPORT", label: "Member support" },
                  ]}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <FInput name="name" label="Your name" required />
                  <FInput name="email" type="email" label="Email" required />
                </div>
                <FInput name="subject" label="Subject" required />
                <FTextarea name="message" label="Message" rows={4} required />
                <Submit>Send message</Submit>
              </ActionForm>
            </div>
          </div>
        </Section>
      );

    case "spacer": {
      const h = s(d.size) === "lg" ? "py-12" : s(d.size) === "sm" ? "py-3" : "py-6";
      return (
        <div className={cn("container-page", h)} aria-hidden={!d.divider}>
          {d.divider ? <hr className="border-ink-200" /> : null}
        </div>
      );
    }

    default:
      return null;
  }
}

async function Hero({ d }: { d: D }) {
  const visual = s(d.visual) || "map";
  const img = visual === "image" ? mediaUrl(s(d.imageKey)) : null;
  const showMap = visual === "map";
  const lang = (await cookies()).get("lang")?.value === "bn" ? "bn" : "en";
  let mapData: React.ComponentProps<typeof DistrictMap>["districts"] = [];
  if (showMap) {
    const [shapes, activity] = await Promise.all([districtShapes(), getDistrictActivity()]);
    const act = new Map(activity.map((a) => [a.id, a]));
    mapData = shapes.filter((sh) => act.has(sh.id) && sh.d).map((sh) => ({ ...act.get(sh.id)!, d: sh.d, lat: sh.lat }));
  }
  const hasVisual = showMap || !!img;
  return (
    <section className="relative overflow-hidden bg-paper" aria-labelledby="hero-title">
      <div className={cn("container-page grid items-center gap-12 pt-12 pb-16 sm:pt-16 lg:gap-8 lg:pt-14 lg:pb-20", hasVisual && "lg:grid-cols-12")}>
        <div className={cn(hasVisual ? "lg:col-span-6 xl:col-span-6" : "max-w-4xl py-8")}>
          {s(d.eyebrow) && (
            <p className="rise kicker flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-sun" aria-hidden />
              {s(d.eyebrow)}
            </p>
          )}
          <h1 id="hero-title" className="display-1 rise mt-5 max-w-[13ch]" style={{ animationDelay: "60ms" }}>
            {s(d.title)}
          </h1>
          {s(d.body) && (
            <p className="rise mt-6 max-w-[34rem] text-lead text-ink-600" style={{ animationDelay: "140ms" }}>
              {s(d.body)}
            </p>
          )}
          <div className="rise mt-9 flex flex-wrap gap-3" style={{ animationDelay: "220ms" }}>
            {s(d.primaryLabel) && s(d.primaryHref) && (
              <ButtonLink href={s(d.primaryHref)} size="lg">
                {s(d.primaryLabel)}
              </ButtonLink>
            )}
            {s(d.secondaryLabel) && s(d.secondaryHref) && (
              <ButtonLink href={s(d.secondaryHref)} size="lg" variant="outline">
                {s(d.secondaryLabel)}
              </ButtonLink>
            )}
          </div>
        </div>
        {showMap && mapData.length > 0 && (
          <div className="lg:col-span-6 xl:col-span-6">
            <DistrictMap districts={mapData} width={MAP_WIDTH} height={MAP_HEIGHT} dotRadius={DOT_RADIUS} pitch={DOT_PITCH} extremes={EXTREMES} lang={lang} />
          </div>
        )}
        {img && (
          <div className="lg:col-span-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt={s(d.imageAlt)} fetchPriority="high" className="aspect-[4/5] w-full rounded-[var(--radius-panel)] object-cover sm:aspect-[4/3] lg:aspect-[4/5]" />
          </div>
        )}
      </div>
    </section>
  );
}

type EventFull = Parameters<typeof seatsInfo>[0] & { featured?: boolean; endsAt?: Date | null };

/** The next event, presented as a ticket: date stub, details, and a perforated registration strip. */
function FeaturedEvent({ e, tone, className }: { e: EventFull; tone: Tone; className?: string }) {
  const seats = seatsInfo(e);
  const notch = tone === "mist" ? "bg-mist" : "bg-paper";
  const when = new Date(e.startsAt).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: tz });
  return (
    <article className={cn("group relative flex flex-col rounded-[var(--radius-panel)] border border-ink-200 bg-white", className)}>
      <div className="flex flex-1 gap-5 p-6 sm:gap-8 sm:p-8">
        <DateStamp d={e.startsAt} size="lg" />
        <div className="min-w-0 flex-1 border-l border-ink-200 pl-5 sm:pl-8">
          <p className="flex flex-wrap items-center gap-2">
            <Chip tone="brand">{EVENT_TYPE_LABEL[e.type as keyof typeof EVENT_TYPE_LABEL] ?? e.type}</Chip>
            <Chip tone="line">{e.mode === "ONLINE" ? "Online" : e.mode === "HYBRID" ? "Hybrid" : "In person"}</Chip>
          </p>
          <h3 className="display-3 mt-4">
            <Link href={`/events/${e.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
              {e.title}
            </Link>
          </h3>
          <p className="mt-3 text-body text-ink-600">{e.summary}</p>
          <ul className="mt-5 space-y-1.5 text-small text-ink-700">
            <li className="flex items-center gap-2">
              <Clock className="size-4 text-ink-400" aria-hidden />
              {when}
            </li>
            <li className="flex items-center gap-2">
              {e.mode === "ONLINE" ? <Wifi className="size-4 text-ink-400" aria-hidden /> : <MapPin className="size-4 text-ink-400" aria-hidden />}
              {e.mode === "ONLINE" ? "Online" : `${e.venue}${e.district ? `, ${e.district.name}` : ""}`}
            </li>
          </ul>
        </div>
      </div>
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-dashed border-ink-300 px-6 py-5 sm:px-8">
        <span aria-hidden className={cn("absolute -top-3 -left-3 size-6 rounded-full border border-ink-200", notch)} style={{ clipPath: "inset(0 0 0 50%)" }} />
        <span aria-hidden className={cn("absolute -top-3 -right-3 size-6 rounded-full border border-ink-200", notch)} style={{ clipPath: "inset(0 50% 0 0)" }} />
        {seats && (
          <div className="min-w-48 flex-1">
            <p className={cn("text-small font-medium", seats.closed ? "text-ink-500" : seats.left > 0 ? "text-ink-800" : "text-mustard-600")}>{seats.label}</p>
            {!seats.closed && (
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-valuenow={Math.round(seats.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Seats taken">
                <span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.max(2, seats.pct)}%` }} />
              </span>
            )}
          </div>
        )}
        <span className="relative z-10 ml-auto inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors group-hover:bg-brand-700">{seats?.closed ? "View details" : seats && seats.left === 0 ? "Join the waitlist" : "Register"}</span>
      </div>
    </article>
  );
}

/** Lead story without a cover image: set as a typographic panel. */
function LeadStory({ s: st, tone }: { s: { slug: string; title: string; excerpt: string; category: string; publishedAt: Date | null; authorName: string }; tone: Tone }) {
  return (
    <article className={cn("group relative flex flex-col rounded-[var(--radius-panel)] p-8 sm:p-10", tone === "mist" ? "bg-white" : "bg-mist")}>
      <p className="text-meta text-ink-500">
        <span className="font-medium text-brand-700">{st.category}</span>
        <span className="mx-2 text-ink-300" aria-hidden>
          /
        </span>
        <time dateTime={st.publishedAt?.toISOString()}>{fmtDate(st.publishedAt)}</time>
      </p>
      <h3 className="display-2 mt-4 max-w-[20ch] group-hover:text-brand-800">
        <Link href={`/stories/${st.slug}`} className="after:absolute after:inset-0">
          {st.title}
        </Link>
      </h3>
      <p className="mt-5 max-w-[36rem] text-lead text-ink-600">{st.excerpt}</p>
      <p className="flex items-center justify-between gap-4 pt-12 text-small">
        <span className="text-ink-500">By {st.authorName}</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-brand-700">
          Read the story <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </p>
    </article>
  );
}
