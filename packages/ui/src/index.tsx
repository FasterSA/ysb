/**
 * YSB design system primitives shared by the public website and the admin panel.
 * Restrained by design: white surfaces, ink typography, one green brand colour, thin borders.
 */
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* The public site defines named font sizes (text-meta/small/body/lead). Without registering them,
   tailwind-merge treats them as colours and drops them when a text-colour class follows. */
const twMerge = extendTailwindMerge({ extend: { classGroups: { "font-size": [{ text: ["meta", "small", "body", "lead"] }] } } });
export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

// ───────── Buttons ─────────
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "navy" | "light" | "outline-light";
type Size = "sm" | "md" | "lg";
const btnBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap";
const btnVariant: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)] hover:bg-brand-700",
  navy: "bg-navy text-white hover:bg-ink-700",
  secondary: "bg-ink-100 text-ink-900 hover:bg-ink-200",
  outline: "border border-ink-300 bg-white text-ink-900 hover:border-ink-400 hover:bg-ink-50",
  ghost: "text-ink-700 hover:bg-ink-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
  light: "bg-white text-brand-900 hover:bg-brand-50 focus-visible:outline-mustard-300",
  "outline-light": "border border-white/35 text-white hover:border-white/70 hover:bg-white/10 focus-visible:outline-mustard-300",
};
const btnSize: Record<Size, string> = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]" };
export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) => cn(btnBase, btnVariant[variant], btnSize[size], className);

export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={p.type ?? "button"} className={buttonClass(variant, size, className)} {...p} />;
}
export function ButtonLink({ variant = "primary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...p} />;
}

// ───────── Badges ─────────
export type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "navy" | "outline";
const tones: Record<Tone, string> = {
  neutral: "bg-ink-100 text-ink-700",
  green: "bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200",
  red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
  blue: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200",
  navy: "bg-navy text-white",
  outline: "ring-1 ring-inset ring-ink-200 text-ink-700",
};
export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

const STATUS_TONES: Record<string, [Tone, string]> = {
  PENDING: ["amber", "Pending"],
  PENDING_EMAIL: ["amber", "Email unverified"],
  MORE_INFO: ["blue", "More info required"],
  VERIFIED: ["green", "Verified"],
  APPROVED: ["green", "Approved"],
  ACTIVE: ["green", "Active"],
  ACCEPTED: ["green", "Accepted"],
  CONFIRMED: ["green", "Confirmed"],
  PUBLISHED: ["green", "Published"],
  COMPLETED: ["green", "Completed"],
  REVIEWED: ["green", "Reviewed"],
  RESOLVED: ["green", "Resolved"],
  WINNER: ["green", "Winner"],
  FINALIST: ["blue", "Finalist"],
  SHORTLISTED: ["blue", "Shortlisted"],
  ELIGIBLE: ["blue", "Eligible"],
  UNDER_JURY_REVIEW: ["blue", "Jury review"],
  SUBMITTED: ["blue", "Submitted"],
  SCHEDULED: ["blue", "Scheduled"],
  IN_PROGRESS: ["blue", "In progress"],
  REVIEWING: ["blue", "Reviewing"],
  NEW: ["amber", "New"],
  OPEN: ["amber", "Open"],
  ESCALATED: ["red", "Escalated"],
  WAITLISTED: ["amber", "Waitlisted"],
  ELIGIBILITY_CHECK: ["amber", "Eligibility check"],
  DRAFT: ["neutral", "Draft"],
  NOT_SUBMITTED: ["neutral", "Not submitted"],
  ARCHIVED: ["neutral", "Archived"],
  WITHDRAWN: ["neutral", "Withdrawn"],
  CANCELLED: ["neutral", "Cancelled"],
  CLOSED: ["neutral", "Closed"],
  DISMISSED: ["neutral", "Dismissed"],
  NOT_SELECTED: ["neutral", "Not selected"],
  DEACTIVATED: ["neutral", "Deactivated"],
  REJECTED: ["red", "Rejected"],
  DECLINED: ["red", "Declined"],
  INELIGIBLE: ["red", "Ineligible"],
  SUSPENDED: ["red", "Suspended"],
  RETURNED: ["red", "Returned"],
  ACTIONED: ["green", "Actioned"],
};
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const [tone, label] = STATUS_TONES[status] ?? ["neutral", status.replace(/_/g, " ").toLowerCase()];
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  );
}

export function VerifiedMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-label="Verified" role="img" className={cn("inline size-4 shrink-0 text-brand-600", className)}>
      <path fill="currentColor" d="M10 1.5l2.2 1.6 2.7-.2.9 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.9 2.6-2.7-.2L10 18.5l-2.2-1.6-2.7.2-.9-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.9-2.6 2.7.2z" />
      <path d="M6.5 10.2l2.2 2.2 4.8-4.8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ───────── Layout ─────────
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-[var(--radius-card)] border border-ink-200 bg-white", className)} {...p} />;
}
export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageTitle({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: ReactNode; hint?: ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-[13px] text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 transition hover:border-ink-300">
      {body}
    </Link>
  ) : (
    <div className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4">{body}</div>
  );
}

export function EmptyState({ title, body, action, className }: { title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white px-6 py-10 text-center", className)}>
      <p className="font-medium">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "info", title, children, className }: { tone?: "info" | "success" | "warning" | "error"; title?: ReactNode; children?: ReactNode; className?: string }) {
  const t = { info: "border-blue-200 bg-blue-50 text-blue-900", success: "border-brand-200 bg-brand-50 text-brand-900", warning: "border-amber-200 bg-amber-50 text-amber-900", error: "border-red-200 bg-red-50 text-red-900" }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", t, className)}>
      {title && <p className="font-medium">{title}</p>}
      {children && <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>}
    </div>
  );
}

// ───────── Tables ─────────
export function Table({ head, children, className, minWidth = 640 }: { head: ReactNode[]; children: ReactNode; className?: string; minWidth?: number }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-ink-200 text-left text-xs font-medium text-ink-500">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">{children}</tbody>
      </table>
    </div>
  );
}
export function Td({ className, ...p }: ComponentProps<"td">) {
  return <td className={cn("px-4 py-3 align-top", className)} {...p} />;
}

// ───────── Forms ─────────
const control =
  "block w-full rounded-lg border border-ink-300 bg-white px-3 text-[length:var(--control-fs,0.875rem)] text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none disabled:bg-ink-50 aria-invalid:border-red-500";

export function Field({ label, name, id, error, hint, required, children, className }: { label: ReactNode; name?: string; id?: string; error?: string; hint?: ReactNode; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id ?? name} className="mb-1.5 block text-[length:var(--label-fs,0.875rem)] font-medium text-ink-900">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      {children}
      {error ? (
        <p id={id || name ? `${id ?? name}-error` : undefined} className="mt-1 text-[13px] text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-[13px] text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}
export function Input({ className, invalid, ...p }: ComponentProps<"input"> & { invalid?: boolean }) {
  return <input id={p.id ?? p.name} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${p.id ?? p.name}-error` : undefined} className={cn(control, "h-[var(--control-h,2.5rem)]", className)} {...p} />;
}
export function Textarea({ className, invalid, ...p }: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return <textarea id={p.id ?? p.name} aria-invalid={invalid || undefined} className={cn(control, "min-h-24 py-2", className)} {...p} />;
}
export function Select({ className, invalid, children, ...p }: ComponentProps<"select"> & { invalid?: boolean }) {
  return (
    <select id={p.id ?? p.name} aria-invalid={invalid || undefined} className={cn(control, "h-[var(--control-h,2.5rem)] pr-8", className)} {...p}>
      {children}
    </select>
  );
}
export function Checkbox({ label, description, className, ...p }: ComponentProps<"input"> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-2.5 text-[length:var(--label-fs,0.875rem)] text-ink-700", className)}>
      <input type="checkbox" className="mt-0.5 size-4 rounded border-ink-300 accent-brand-600" {...p} />
      <span>
        {label}
        {description && <span className="block text-[13px] text-ink-500">{description}</span>}
      </span>
    </label>
  );
}

export function pageWindow(page: number, pages: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  const add = (n: number) => out.push(n);
  const lo = Math.max(2, page - 1);
  const hi = Math.min(pages - 1, page + 1);
  add(1);
  if (lo > 2) out.push("…");
  for (let i = lo; i <= hi; i++) add(i);
  if (hi < pages - 1) out.push("…");
  if (pages > 1) add(pages);
  return out;
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-between gap-4 text-sm">
      {page > 1 ? (
        <Link className={buttonClass("outline", "sm")} href={href(page - 1)} rel="prev">
          Previous
        </Link>
      ) : (
        <span className={buttonClass("outline", "sm", "pointer-events-none opacity-40")} aria-hidden>
          Previous
        </span>
      )}
      <ol className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, pages).map((n, i) =>
          n === "…" ? (
            <li key={`gap-${i}`} className="px-1 text-ink-400" aria-hidden>
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
                className={cn("inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 tabular-nums transition-colors", n === page ? "bg-ink-900 font-medium text-white" : "text-ink-700 hover:bg-ink-100")}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ol>
      <span className="text-ink-500 tabular-nums sm:hidden">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link className={buttonClass("outline", "sm")} href={href(page + 1)} rel="next">
          Next
        </Link>
      ) : (
        <span className={buttonClass("outline", "sm", "pointer-events-none opacity-40")} aria-hidden>
          Next
        </span>
      )}
    </nav>
  );
}

export function Avatar({ name, src, size = 40, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zঀ-৿]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className={cn("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-brand-800 ring-1 ring-brand-100", className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || "•"}
    </span>
  );
}

/** Brand mark: a sprouting "Y" whose leaves cradle the rising sun of the flag. */
export function LogoMark({ size = 32, inverted, className }: { size?: number; inverted?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={cn("shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill={inverted ? "#FFFFFF" : "#006A4E"} />
      <circle cx="16" cy="9.5" r="3.8" fill="#E4313F" />
      <path d="M16 26.5V18.2" stroke={inverted ? "#006A4E" : "#FFFFFF"} strokeWidth="2.7" strokeLinecap="round" fill="none" />
      <path d="M16 18.6C15.6 14.6 12.4 11.7 7.6 11.2C7.9 15.6 11.2 18.5 16 18.6Z" fill={inverted ? "#006A4E" : "#FFFFFF"} />
      <path d="M16 18.6C16.4 14.6 19.6 11.7 24.4 11.2C24.1 15.6 20.8 18.5 16 18.6Z" fill={inverted ? "#006A4E" : "#FFFFFF"} />
    </svg>
  );
}

export function Logo({ name = "Youth Startup Bangladesh", tagline, dark, src, wordmarkClassName, size = 32 }: { name?: string; tagline?: string; dark?: boolean; src?: string | null; wordmarkClassName?: string; size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="rounded-lg object-contain" style={{ width: size, height: size }} />
      ) : (
        <LogoMark size={size} />
      )}
      <span className="leading-tight">
        <span className={cn("block text-[15px] font-semibold tracking-tight", dark ? "text-white" : "text-ink-900", wordmarkClassName)}>{name}</span>
        {tagline && <span className={cn("mt-0.5 block text-[11px] tracking-wide", dark ? "text-ink-300" : "text-ink-500")}>{tagline}</span>}
      </span>
    </span>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 rounded-full bg-ink-100", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Tabs({ tabs, current }: { tabs: { href: string; label: string; count?: number; key: string }[]; current: string }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined} className={cn("-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap", t.key === current ? "border-brand-600 font-medium text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900")}>
          {t.label}
          {t.count != null && <span className="ml-1.5 rounded-full bg-ink-100 px-1.5 text-xs text-ink-700 tabular-nums">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-ink-500">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden>/</span>}
          {it.href ? (
            <Link href={it.href} className="hover:text-ink-900">
              {it.label}
            </Link>
          ) : (
            <span className="text-ink-700">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function fmtDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", ...opts });
}
export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export const fmtNum = (n: number) => new Intl.NumberFormat("en-IN").format(n);
export { Markdown } from "./markdown";
