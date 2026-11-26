import Link from "next/link";
import { CalendarDays, Clock, MapPin, Wifi } from "lucide-react";
import { VerifiedMark, cn, fmtDate } from "@ysb/ui";
import { STAGE_LABEL, EVENT_TYPE_LABEL } from "@ysb/core";
import { mediaUrl } from "@/lib/media";
import { Chip, Heading, Monogram, Portrait } from "./site";

/** @deprecated kept for older imports; use <Heading> from ./site */
export function SectionHead({ eyebrow, title, body, action }: { eyebrow?: string; title?: string; body?: string; action?: React.ReactNode }) {
  return <Heading eyebrow={eyebrow} title={title} body={body} action={action} />;
}

const tz = "Asia/Dhaka";
const AVAIL: Record<string, [string, string]> = {
  open: ["bg-brand-500", "Open to connect"],
  limited: ["bg-mustard-400", "Limited availability"],
  closed: ["bg-ink-300", "Not available now"],
};

type FounderLite = {
  slug: string;
  fullName: string;
  headline: string | null;
  photoKey: string | null;
  verificationStatus: string;
  district: { name: string; division: { name: string } } | null;
  skills: string[];
  user?: { founder: { founderType: string; ventureStage: string; availability: string } | null; businessesOwned?: { name: string; slug: string }[] };
};

/** Portrait-led founder card: photo (or monogram) first, then name, headline and place. */
export function FounderCard({ f }: { f: FounderLite }) {
  const fo = f.user?.founder;
  return (
    <article className="group relative flex flex-col">
      <div className="relative overflow-hidden rounded-[var(--radius-card)]">
        <Portrait name={f.fullName} src={mediaUrl(f.photoKey)} className="aspect-[5/4] w-full transition-transform duration-500 group-hover:scale-[1.02]" textClass="text-[2.25rem] sm:text-[3.25rem]" />
        {fo && <span className="absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-white/90 px-2.5 py-0.5 text-meta font-medium text-ink-800 backdrop-blur-sm sm:top-3 sm:left-3">{STAGE_LABEL[fo.ventureStage as keyof typeof STAGE_LABEL]}</span>}
      </div>
      <h3 className="title mt-3 flex items-center gap-1.5 text-[1.0625rem] sm:mt-4 sm:text-[1.25rem]">
        <Link href={`/founders/${f.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
          {f.fullName}
        </Link>
        {f.verificationStatus === "VERIFIED" && <VerifiedMark />}
      </h3>
      {f.headline && <p className="mt-1 line-clamp-2 text-small text-ink-600">{f.headline}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-meta text-ink-500">
        {f.district && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {f.district.name}
          </span>
        )}
        {fo && <span>{fo.founderType}</span>}
      </div>
    </article>
  );
}

type BizLite = { slug: string; name: string; tagline: string | null; logoKey: string | null; verificationStatus: string; stage: string; category: { name: string }; district: { name: string } | null };

export function StartupLogo({ b, size = "size-14", text = "text-xl" }: { b: { name: string; logoKey: string | null }; size?: string; text?: string }) {
  const logo = mediaUrl(b.logoKey);
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" loading="lazy" className={cn(size, "shrink-0 rounded-xl border border-ink-200 bg-white object-cover")} />
  ) : (
    <Monogram name={b.name} className={cn(size, "shrink-0")} rounded="rounded-xl" textClass={text} />
  );
}

/** Directory card for a venture. */
export function StartupCard({ b }: { b: BizLite }) {
  return (
    <article className="group relative flex flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-5 transition-colors duration-200 hover:border-brand-300">
      <div className="flex items-start justify-between gap-3">
        <StartupLogo b={b} />
        <Chip tone="mist">{STAGE_LABEL[b.stage as keyof typeof STAGE_LABEL]}</Chip>
      </div>
      <h3 className="title mt-4 flex items-center gap-1.5">
        <Link href={`/startups/${b.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
          {b.name}
        </Link>
        {b.verificationStatus === "VERIFIED" && <VerifiedMark />}
      </h3>
      {b.tagline && <p className="mt-1 line-clamp-2 text-small text-ink-600">{b.tagline}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-meta text-ink-500">
        <span>{b.category.name}</span>
        {b.district && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {b.district.name}
          </span>
        )}
      </div>
    </article>
  );
}

/** Horizontal row used where ventures are listed rather than browsed (homepage, profiles). */
export function StartupRow({ b }: { b: BizLite }) {
  return (
    <li className="group relative flex items-center gap-4 py-4 sm:gap-5">
      <StartupLogo b={b} size="size-12" text="text-lg" />
      <div className="min-w-0 flex-1">
        <h3 className="title-sm flex items-center gap-1.5">
          <Link href={`/startups/${b.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
            {b.name}
          </Link>
          {b.verificationStatus === "VERIFIED" && <VerifiedMark />}
        </h3>
        {b.tagline && <p className="mt-0.5 truncate text-small text-ink-600">{b.tagline}</p>}
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-1 text-meta text-ink-500 sm:flex">
        <span>{b.category.name}</span>
        <span>
          {STAGE_LABEL[b.stage as keyof typeof STAGE_LABEL]}
          {b.district ? `, ${b.district.name}` : ""}
        </span>
      </div>
    </li>
  );
}

type EventLite = { slug: string; title: string; summary: string; startsAt: Date; endsAt?: Date | null; venue: string; type: string; mode: string; capacity: number; registrationDeadline?: Date | null; district: { name: string } | null; _count?: { registrations: number } };

export function DateStamp({ d, size = "md", dark }: { d: Date; size?: "md" | "lg"; dark?: boolean }) {
  const date = new Date(d);
  return (
    <span className={cn("flex shrink-0 flex-col items-center justify-center text-center leading-none", size === "lg" ? "w-20" : "w-14")}>
      <span className={cn("text-meta font-semibold text-signal", dark && "text-[#ff8a93]")}>{date.toLocaleString("en-GB", { month: "short", timeZone: tz })}</span>
      <span className={cn("numeral mt-1", size === "lg" ? "text-[3.25rem]" : "text-[2rem]")}>{date.toLocaleString("en-GB", { day: "numeric", timeZone: tz })}</span>
      <span className={cn("mt-1 text-meta", dark ? "text-white/60" : "text-ink-500")}>{date.toLocaleString("en-GB", { weekday: "short", timeZone: tz })}</span>
    </span>
  );
}

export function seatsInfo(e: EventLite) {
  if (!e._count) return null;
  const taken = e._count.registrations;
  const left = Math.max(0, e.capacity - taken);
  const ended = new Date(e.endsAt ?? e.startsAt) < new Date();
  const closed = ended || (!!e.registrationDeadline && new Date(e.registrationDeadline) < new Date());
  const f = (x: number) => new Intl.NumberFormat("en-IN").format(x);
  const label = ended ? (taken ? `Ended, ${f(taken)} registered` : "Ended") : closed ? "Registration closed" : left === 0 ? "Full: join the waitlist" : taken === 0 ? `${f(e.capacity)} seats available` : `${f(left)} of ${f(e.capacity)} seats left`;
  return { taken, left, pct: e.capacity ? Math.min(100, (taken / e.capacity) * 100) : 0, closed, label };
}

const place = (e: EventLite) => (e.mode === "ONLINE" ? "Online" : e.district?.name ? `${e.venue}, ${e.district.name}` : e.venue);
const time = (d: Date) => new Date(d).toLocaleString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: tz });

/** Ticket-style event card: date stub, details, perforated edge. */
export function EventCard({ e }: { e: EventLite }) {
  const seats = seatsInfo(e);
  return (
    <article className="group relative flex min-w-0 rounded-[var(--radius-card)] border border-ink-200 bg-white transition-colors duration-200 hover:border-brand-300">
      <div className="flex items-center border-r border-dashed border-ink-200 px-3 py-5 sm:px-4">
        <DateStamp d={e.startsAt} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <p className="text-meta font-medium text-brand-700">{EVENT_TYPE_LABEL[e.type as keyof typeof EVENT_TYPE_LABEL] ?? e.type}</p>
        <h3 className="title-sm mt-1">
          <Link href={`/events/${e.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
            {e.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-small text-ink-600">{e.summary}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-meta text-ink-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {time(e.startsAt)}
          </span>
          <span className="inline-flex max-w-full min-w-0 items-center gap-1">
            {e.mode === "ONLINE" ? <Wifi className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}
            <span className="truncate">{place(e)}</span>
          </span>
          {seats && <span className={cn("font-medium", seats.closed ? "text-ink-500" : seats.left > 0 ? "text-brand-700" : "text-mustard-600")}>{seats.label}</span>}
        </div>
      </div>
    </article>
  );
}

type StoryLite = { slug: string; title: string; excerpt: string; category: string; publishedAt: Date | null; coverKey?: string | null; authorName?: string };

/** Editorial story preview. `size` controls the headline scale; covers appear only when uploaded. */
export function StoryCard({ s, href, large, size, hideCover }: { s: StoryLite; href: string; large?: boolean; size?: "sm" | "md" | "lg"; hideCover?: boolean }) {
  const sz = size ?? (large ? "lg" : "md");
  const cover = !hideCover && s.coverKey ? mediaUrl(s.coverKey) : null;
  return (
    <article className="group relative flex flex-col">
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" loading="lazy" className={cn("mb-5 w-full rounded-[var(--radius-card)] object-cover", sz === "lg" ? "aspect-[16/10]" : "aspect-[16/9]")} />
      )}
      <p className="text-meta text-ink-500">
        <span className="font-medium text-brand-700">{s.category}</span>
        <span className="mx-2 text-ink-300" aria-hidden>
          /
        </span>
        <time dateTime={s.publishedAt?.toISOString()}>{fmtDate(s.publishedAt)}</time>
      </p>
      <h3 className={cn("mt-2 group-hover:text-brand-800", sz === "lg" ? "display-3" : sz === "md" ? "title" : "title-sm")}>
        <Link href={href} className="after:absolute after:inset-0">
          {s.title}
        </Link>
      </h3>
      {sz !== "sm" && <p className={cn("mt-2 text-ink-600", sz === "lg" ? "text-body" : "line-clamp-3 text-small")}>{s.excerpt}</p>}
      {s.authorName && sz === "lg" && <p className="mt-4 text-meta text-ink-500">By {s.authorName}</p>}
    </article>
  );
}

type MentorLite = { id: string; title: string; organisation: string | null; expertise: string[]; availability: string; yearsExperience: number; user: { profile: { fullName: string; slug: string; photoKey: string | null; district: { name: string } | null } | null } };

export function Availability({ value, className, context = "mentor" }: { value: string; className?: string; context?: "mentor" | "founder" }) {
  const [dot, label] = AVAIL[value] ?? ["bg-ink-300", value];
  if (context === "founder")
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-meta text-ink-600", className)}>
        <span className={cn("size-2 rounded-full", dot)} aria-hidden />
        {label}
      </span>
    );
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-meta text-ink-600", className)}>
      <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      {value === "open" ? "Accepting requests" : value === "closed" ? "Not accepting now" : label}
    </span>
  );
}

export function MentorCard({ m }: { m: MentorLite }) {
  const p = m.user.profile!;
  return (
    <article className="group relative flex flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-5 transition-colors duration-200 hover:border-brand-300">
      <div className="flex items-start gap-4">
        <Portrait name={p.fullName} src={mediaUrl(p.photoKey)} className="size-16 shrink-0" rounded="rounded-full" textClass="text-xl" />
        <div className="min-w-0">
          <h3 className="title-sm">
            <Link href={`/mentors/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
              {p.fullName}
            </Link>
          </h3>
          <p className="mt-0.5 text-small text-ink-600">
            {m.title}
            {m.organisation ? `, ${m.organisation}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {m.expertise.slice(0, 3).map((x) => (
          <Chip key={x} tone="mist">
            {x}
          </Chip>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <Availability value={m.availability} />
        <span className="text-meta text-ink-500">{m.yearsExperience} yrs experience</span>
      </div>
    </article>
  );
}

/** Compact mentor row for lists. */
export function MentorRow({ m }: { m: MentorLite }) {
  const p = m.user.profile!;
  return (
    <li className="group relative flex items-start gap-4 py-5">
      <Portrait name={p.fullName} src={mediaUrl(p.photoKey)} className="size-13 shrink-0" rounded="rounded-full" textClass="text-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="title-sm">
            <Link href={`/mentors/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
              {p.fullName}
            </Link>
          </h3>
          <Availability value={m.availability} />
        </div>
        <p className="mt-0.5 text-small text-ink-600">
          {m.title}
          {m.organisation ? `, ${m.organisation}` : ""}
        </p>
        <p className="mt-2 text-meta text-ink-500">{m.expertise.slice(0, 3).join(", ")}</p>
      </div>
    </li>
  );
}

export function DateLine({ d }: { d: Date }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <CalendarDays className="size-4" aria-hidden />
      {new Date(d).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
    </span>
  );
}
