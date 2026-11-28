import { Lock } from "lucide-react";
import { ButtonLink, VerifiedMark, cn } from "@ysb/ui";
import { Breadcrumbs, Chip, Monogram } from "./site";

type Crumb = { label: string; href?: string };
type Meta = { icon?: React.ReactNode; label: React.ReactNode };

/**
 * Shared header for public profiles (founder, venture, mentor, institution).
 * Mist band, large portrait or logo, display name, one-line role, meta row, chips and actions.
 * `cover` (ventures) renders a wide image above with the logo overlapping it.
 */
export function ProfileHero({
  crumbs,
  media,
  kicker,
  name,
  verified,
  subtitle,
  meta,
  chips,
  actions,
  cover,
  children,
}: {
  crumbs: Crumb[];
  media: React.ReactNode;
  kicker?: React.ReactNode;
  name: string;
  verified?: boolean;
  subtitle?: React.ReactNode;
  meta?: Meta[];
  chips?: React.ReactNode;
  actions?: React.ReactNode;
  cover?: string | null;
  children?: React.ReactNode;
}) {
  const shownMeta = (meta ?? []).filter((m) => m.label !== null && m.label !== undefined && m.label !== "");
  return (
    <section className="border-b border-mist-200 bg-mist">
      <div className="container-page pt-8 pb-10 lg:pt-10 lg:pb-12">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, ...crumbs]} />
        {cover && (
          <div className="relative mb-0 overflow-hidden rounded-[var(--radius-panel)] bg-mist-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" className="aspect-[3/1] w-full object-cover sm:aspect-[4/1]" decoding="async" />
          </div>
        )}
        <div className={cn("flex flex-col gap-6 lg:flex-row lg:gap-10", cover ? "lg:items-end sm:px-6" : "lg:items-center")}>
          <div className={cn("flex min-w-0 flex-1 flex-col gap-6 sm:flex-row sm:gap-8", cover ? "sm:items-end" : "sm:items-center")}>
            <div className={cn("shrink-0", cover && "-mt-12 sm:-mt-16")}>{media}</div>
            <div className="min-w-0 flex-1">
              {kicker && <p className="kicker mb-2">{kicker}</p>}
              <h1 className="display-2 break-words">
                {name}
                {verified && (
                  <span className="ml-3 inline-flex translate-y-[-0.3em] items-center gap-1 rounded-full bg-white px-2.5 py-1 align-middle font-text text-meta font-semibold tracking-normal text-brand-800 ring-1 ring-brand-200">
                    <VerifiedMark className="size-4" /> Verified
                  </span>
                )}
              </h1>
              {subtitle && <p className="mt-3 max-w-[44rem] text-lead text-ink-600">{subtitle}</p>}
              {shownMeta.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-small text-ink-600">
                  {shownMeta.map((m, i) => (
                    <li key={i} className="inline-flex items-center gap-1.5">
                      {m.icon}
                      {m.label}
                    </li>
                  ))}
                </ul>
              )}
              {chips && <div className="mt-4 flex flex-wrap gap-2">{chips}</div>}
            </div>
          </div>
          {actions && <div className={cn("flex flex-wrap items-start gap-2 lg:max-w-[22rem] lg:shrink-0 lg:justify-end", cover && "lg:pb-1")}>{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Square portrait/logo frame used in ProfileHero. */
export function ProfileMedia({ name, src, shape = "portrait", ring }: { name: string; src?: string | null; shape?: "portrait" | "logo"; ring?: boolean }) {
  const size = shape === "portrait" ? "size-28 sm:size-36" : "size-24 sm:size-28";
  const rounded = shape === "portrait" ? "rounded-[var(--radius-panel)]" : "rounded-2xl";
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={cn(size, rounded, "border border-ink-200 bg-white object-cover", ring && "ring-4 ring-mist")} />
  ) : (
    <Monogram name={name} className={cn(size, ring && "ring-4 ring-mist")} rounded={rounded} textClass={shape === "portrait" ? "text-[2.75rem] sm:text-[3.25rem]" : "text-[2.25rem]"} />
  );
}

/** Titled group of chips for profile asides (skills, interests, languages). */
export function ChipGroup({ title, items, tone = "line" }: { title: string; items: string[]; tone?: "line" | "mist" | "brand" }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-meta font-semibold tracking-wide text-ink-500 uppercase">{title}</h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {items.map((x) => (
          <Chip key={x} tone={tone}>
            {x}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** Two-column body used under a ProfileHero. */
export function ProfileBody({ main, aside }: { main: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className="container-page grid grid-cols-1 gap-12 py-12 lg:grid-cols-12 lg:gap-14 lg:py-16">
      <div className="min-w-0 space-y-12 lg:col-span-8">{main}</div>
      <aside className="lg:col-span-4">
        <div className="space-y-5 lg:sticky lg:top-28">{aside}</div>
      </aside>
    </div>
  );
}

/** Shown when a profile is limited to signed-in members. */
export function MembersOnly({ name, next, kind = "profile" }: { name: string; next: string; kind?: string }) {
  return (
    <section className="bg-mist">
      <div className="container-page flex flex-col items-center py-20 text-center lg:py-28">
        <div className="relative">
          <Monogram name={name} className="size-28" rounded="rounded-[var(--radius-panel)]" textClass="text-[2.75rem]" />
          <span className="absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full border-4 border-mist bg-forest text-white">
            <Lock className="size-4" aria-hidden />
          </span>
        </div>
        <h1 className="display-3 mt-8">{name}</h1>
        <p className="mt-3 max-w-md text-body text-ink-600">This {kind} is visible to signed-in YSB members only. Members choose who can see their details.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href={`/login?next=${encodeURIComponent(next)}`} size="lg">
            Log in to view
          </ButtonLink>
          <ButtonLink href="/register" size="lg" variant="outline">
            Join YSB
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
