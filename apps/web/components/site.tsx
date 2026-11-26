import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@ysb/ui";

/** Section surfaces. "paper" and "mist" alternate; "forest" and "brand" are reserved for one band each per page. */
export type Tone = "paper" | "mist" | "forest" | "brand";
const toneClass: Record<Tone, string> = {
  paper: "bg-paper text-ink-900",
  mist: "bg-mist text-ink-900",
  forest: "on-dark bg-forest text-white",
  brand: "on-dark bg-brand-700 text-white",
};

export function Section({ tone = "paper", className, children, id, labelledBy, tight }: { tone?: Tone; className?: string; children: React.ReactNode; id?: string; labelledBy?: string; tight?: boolean }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn(toneClass[tone], tight ? "py-12 lg:py-16" : "py-16 sm:py-20 lg:py-28", className)}>
      <div className="container-page">{children}</div>
    </section>
  );
}

/**
 * Section heading. "split" puts the title and the description side by side on wide screens;
 * "stack" keeps them together on the left with an optional action on the right.
 */
export function Heading({ eyebrow, title, body, action, layout = "stack", dark, id, as: As = "h2", className }: { eyebrow?: string; title?: string; body?: string; action?: React.ReactNode; layout?: "stack" | "split"; dark?: boolean; id?: string; as?: "h1" | "h2"; className?: string }) {
  if (!title && !eyebrow) return null;
  const kicker = eyebrow ? <p className={cn("kicker mb-3", dark && "!text-brand-200")}>{eyebrow}</p> : null;
  const h = title ? (
    <As id={id} className={cn(As === "h1" ? "display-1" : "display-2", "max-w-[22ch]")}>
      {title}
    </As>
  ) : null;
  const p = body ? <p className={cn("text-lead", dark ? "text-white/75" : "text-ink-600")}>{body}</p> : null;
  if (layout === "split")
    return (
      <div className={cn("grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-10", className)}>
        <div className="lg:col-span-7">
          {kicker}
          {h}
        </div>
        {(p || action) && (
          <div className="lg:col-span-5">
            {p && <div className="max-w-[34rem]">{p}</div>}
            {action && <div className={p ? "mt-5" : ""}>{action}</div>}
          </div>
        )}
      </div>
    );
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-3xl">
        {kicker}
        {h}
        {p && <div className="mt-4 max-w-[38rem]">{p}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Text link for "see all" style navigation. The arrow nudges on hover. */
export function MoreLink({ href, children, dark, external, className }: { href: string; children: React.ReactNode; dark?: boolean; external?: boolean; className?: string }) {
  const Icon = external ? ArrowUpRight : ArrowRight;
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-1.5 text-small font-semibold", dark ? "text-white hover:text-brand-100" : "text-brand-700 hover:text-brand-900", className)} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      <span className="link-underline">{children}</span>
      <Icon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function Chip({ children, tone = "line", className }: { children: React.ReactNode; tone?: "line" | "mist" | "brand" | "mustard" | "dark"; className?: string }) {
  const t = {
    line: "border border-ink-200 text-ink-700",
    mist: "bg-mist text-ink-700",
    brand: "bg-brand-50 text-brand-800",
    mustard: "bg-mustard-100 text-mustard-800",
    dark: "border border-white/20 text-white/80",
  }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-meta font-medium whitespace-nowrap", t, className)}>{children}</span>;
}

const MONO_TINTS = [
  ["#d7efe5", "#034634"],
  ["#fbefcf", "#6a4705"],
  ["#e2e8f0", "#1d2939"],
  ["#b0decc", "#04241b"],
  ["#e4ecf5", "#1e3a5f"],
  ["#f6e6e1", "#7a2e25"],
];
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zঀ-৿]/.test(w) && !/^(dr|md|mr|ms|mrs)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "•";
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Initials tile used when a person or venture has no photo/logo. Tint is stable per name. */
export function Monogram({ name, className, rounded = "rounded-[var(--radius-card)]", textClass = "text-[2.6rem]" }: { name: string; className?: string; rounded?: string; textClass?: string }) {
  const [bg, fg] = MONO_TINTS[hash(name) % MONO_TINTS.length];
  return (
    <span aria-hidden className={cn("flex items-center justify-center font-display font-semibold select-none", rounded, textClass, className)} style={{ background: bg, color: fg, fontStretch: "90%" }}>
      {initials(name)}
    </span>
  );
}

/** Photo if present, otherwise a monogram. */
export function Portrait({ name, src, className, textClass, rounded }: { name: string; src?: string | null; className?: string; textClass?: string; rounded?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" className={cn("object-cover", rounded ?? "rounded-[var(--radius-card)]", className)} />
  ) : (
    <Monogram name={name} className={className} textClass={textClass} rounded={rounded} />
  );
}

export function Breadcrumbs({ items, dark }: { items: { label: string; href?: string }[]; dark?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className={cn("flex flex-wrap items-center gap-1.5 text-small", dark ? "text-white/60" : "text-ink-500")}>
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && (
              <span aria-hidden className={dark ? "text-white/30" : "text-ink-300"}>
                /
              </span>
            )}
            {it.href ? (
              <Link href={it.href} className={cn("hover:underline", dark ? "hover:text-white" : "hover:text-ink-900")}>
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className={dark ? "text-white/85" : "text-ink-700"}>
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Splits "YSB Campus" into a small prefix and the programme name, for typographic programme titles. */
export function splitProgramme(title: string) {
  const m = /^(YSB)\s+(.+)$/.exec(title.trim());
  return m ? { prefix: m[1], name: m[2] } : { prefix: null, name: title };
}

export const DAY_MS = 86_400_000;
export function daysUntil(d: Date | null | undefined) {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / DAY_MS);
}

/** Bordered white panel for asides and grouped details on inner pages. */
export function Panel({ title, description, children, className, footer }: { title?: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; className?: string; footer?: React.ReactNode }) {
  return (
    <div className={cn("rounded-[var(--radius-panel)] border border-ink-200 bg-white", className)}>
      {title && (
        <div className="px-6 pt-6">
          <h2 className="title-sm">{title}</h2>
          {description && <p className="mt-1 text-small text-ink-600">{description}</p>}
        </div>
      )}
      <div className="p-6">{children}</div>
      {footer && <div className="border-t border-ink-100 px-6 py-4">{footer}</div>}
    </div>
  );
}

/** A titled block of body content on detail pages (no card chrome; a rule separates blocks). */
export function Block({ title, children, className, id }: { title?: string; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("border-t border-ink-200 pt-8 first:border-0 first:pt-0", className)} aria-label={title}>
      {title && <h2 className="title mb-4">{title}</h2>}
      {children}
    </section>
  );
}

/** Definition rows for facts in an aside. */
export function Facts({ items }: { items: { label: string; value: React.ReactNode; icon?: React.ReactNode }[] }) {
  const shown = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== "" && i.value !== false);
  return (
    <dl className="divide-y divide-ink-100">
      {shown.map((i) => (
        <div key={i.label} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <dt className="flex items-center gap-2 text-small text-ink-500">
            {i.icon}
            {i.label}
          </dt>
          <dd className="text-right text-small font-medium text-ink-900">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
