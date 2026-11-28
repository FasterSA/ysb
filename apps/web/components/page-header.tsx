import { cn } from "@ysb/ui";
import { Breadcrumbs } from "./site";

/**
 * Inner-page header. Mist band by default; `dark` gives the forest band used once per page for
 * flagship pages (awards). `aside` sits to the right on wide screens (facts, a status, a key date).
 */
export function PageHeader({ eyebrow, title, body, crumbs, children, dark, aside, className }: { eyebrow?: string; title: string; body?: string; crumbs?: { label: string; href?: string }[]; children?: React.ReactNode; dark?: boolean; aside?: React.ReactNode; className?: string }) {
  return (
    <section className={cn(dark ? "on-dark bg-forest text-white" : "border-b border-mist-200 bg-mist", className)}>
      <div className="container-page pt-8 pb-12 lg:pt-10 lg:pb-16">
        {crumbs && <Breadcrumbs dark={dark} items={[{ label: "Home", href: "/" }, ...crumbs]} />}
        <div className={cn("grid gap-10", aside && "lg:grid-cols-12 lg:items-end")}>
          <div className={cn(aside && "lg:col-span-8")}>
            {eyebrow && <p className={cn("kicker mb-4", dark && "!text-brand-200")}>{eyebrow}</p>}
            <h1 className="display-page max-w-[22ch]">{title}</h1>
            {body && <p className={cn("mt-5 max-w-[42rem] text-lead", dark ? "text-white/75" : "text-ink-600")}>{body}</p>}
            {children && <div className="mt-8">{children}</div>}
          </div>
          {aside && <div className="lg:col-span-4">{aside}</div>}
        </div>
      </div>
    </section>
  );
}

/** Small facts block used in page-header asides. Values must come from the database. */
export function HeaderFacts({ items, dark }: { items: { label: string; value: React.ReactNode }[]; dark?: boolean }) {
  const shown = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== 0);
  if (!shown.length) return null;
  return (
    <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-5 border-t pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8", dark ? "border-white/15" : "border-ink-200")}>
      {shown.map((i) => (
        <div key={i.label} className="flex flex-col-reverse">
          <dt className={cn("mt-1 text-small", dark ? "text-white/65" : "text-ink-600")}>{i.label}</dt>
          <dd className="numeral text-[2rem] leading-none">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
