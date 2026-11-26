import Link from "next/link";
import { ChevronDown, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { Button, buttonClass, cn } from "@ysb/ui";
import { DirectoryForm, FiltersPanel, PendingSpinner } from "./directory-client";

type Opt = { value: string; label: string };
export type FilterDef = { name: string; label: string; options: Opt[] };

/** Plain GET form — works without JavaScript, URLs are shareable, back button works. */
export function FilterBar({ action, q, qPlaceholder, filters, values, sort, hidden }: { action: string; q?: string; qPlaceholder?: string; filters: FilterDef[]; values: Record<string, string | undefined>; sort?: Opt[]; hidden?: Record<string, string> }) {
  const active = filters.some((f) => values[f.name]) || !!values.q;
  return (
    <form action={action} method="get" className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4" role="search">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <label htmlFor="q" className="sr-only">
            Search
          </label>
          <input id="q" name="q" defaultValue={q} placeholder={qPlaceholder ?? "Search"} className="h-10 w-full rounded-lg border border-ink-300 pr-3 pl-9 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none" />
        </div>
        <Button type="submit">Search</Button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {filters.map((f) => (
          <div key={f.name}>
            <label htmlFor={`f-${f.name}`} className="mb-1 block text-xs font-medium text-ink-500">
              {f.label}
            </label>
            <select id={`f-${f.name}`} name={f.name} defaultValue={values[f.name] ?? ""} className="h-9 w-full rounded-lg border border-ink-300 bg-white px-2 text-sm focus:border-brand-600 focus:outline-none">
              <option value="">All</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        {sort && (
          <div>
            <label htmlFor="f-sort" className="mb-1 block text-xs font-medium text-ink-500">
              Sort
            </label>
            <select id="f-sort" name="sort" defaultValue={values.sort ?? ""} className="h-9 w-full rounded-lg border border-ink-300 bg-white px-2 text-sm focus:border-brand-600 focus:outline-none">
              {sort.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {active && (
        <div className="mt-3 text-sm">
          <Link href={action} className="text-brand-700 hover:underline">
            Clear all filters
          </Link>
        </div>
      )}
    </form>
  );
}

export function qs(base: string, params: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v !== undefined && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}

// ───────── Public directories ─────────

/**
 * Public directory search: a prominent search field, the first filters inline, the rest under
 * "More filters", removable chips for every active filter, and the result count.
 * Plain GET underneath (shareable URLs, works without JavaScript).
 */
export function DirectoryBar({
  action,
  q,
  qPlaceholder,
  filters,
  values,
  sort,
  hidden,
  count,
  noun,
  note,
  inline = 4,
}: {
  action: string;
  q?: string;
  qPlaceholder?: string;
  filters: FilterDef[];
  values: Record<string, string | undefined>;
  sort?: Opt[];
  hidden?: Record<string, string>;
  count?: number;
  noun?: [string, string];
  note?: React.ReactNode;
  inline?: number;
}) {
  const shown = filters.slice(0, inline);
  const extra = filters.slice(inline);
  const activeFilters = filters.filter((f) => values[f.name]);
  const extraActive = extra.filter((f) => values[f.name]).length;
  const chips = [
    ...(values.q ? [{ key: "q", label: `“${values.q}”` }] : []),
    ...activeFilters.map((f) => ({ key: f.name, label: f.options.find((o) => o.value === values[f.name])?.label ?? values[f.name]! })),
  ];
  const select = (f: FilterDef, cls?: string) => (
    <div key={f.name} className={cls}>
      <label htmlFor={`f-${f.name}`} className="mb-1.5 block text-meta font-medium text-ink-600">
        {f.label}
      </label>
      <select id={`f-${f.name}`} name={f.name} defaultValue={values[f.name] ?? ""} className={cn("h-11 w-full rounded-lg border bg-white px-3 text-small text-ink-900 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none", values[f.name] ? "border-brand-400" : "border-ink-300")}>
        <option value="">All</option>
        {f.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <div>
      <DirectoryForm action={action} className="rounded-[var(--radius-panel)] border border-ink-200 bg-white p-4 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:p-5">
        {Object.entries(hidden ?? {}).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {q !== undefined || qPlaceholder ? (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-400" aria-hidden />
              <label htmlFor="q" className="sr-only">
                Search
              </label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder={qPlaceholder ?? "Search"} className="h-13 w-full rounded-xl border border-ink-300 bg-white pr-4 pl-12 text-body text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none" />
            </div>
            <Button type="submit" size="lg" className="h-13 rounded-xl px-6">
              Search
            </Button>
          </div>
        ) : null}
        {(filters.length > 0 || sort) && (
          <>
            <FiltersPanel activeCount={activeFilters.length}>
              <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end lg:flex-nowrap">
                {shown.map((f) => select(f, "sm:min-w-36 sm:flex-1"))}
                {extra.length > 0 && (
                  <details className="group col-span-2 sm:relative sm:shrink-0" open={extraActive ? true : undefined}>
                    <summary className={cn("flex h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-lg border px-3 text-small font-medium whitespace-nowrap hover:bg-mist [&::-webkit-details-marker]:hidden", extraActive ? "border-brand-400 text-brand-800" : "border-ink-300 text-ink-700")}>
                      <SlidersHorizontal className="size-4" aria-hidden />
                      More filters{extraActive ? ` (${extraActive})` : ""}
                      <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:absolute sm:right-0 sm:z-30 sm:mt-2 sm:w-80 sm:grid-cols-1 sm:rounded-[var(--radius-card)] sm:border sm:border-ink-200 sm:bg-white sm:p-4 sm:shadow-[var(--shadow-pop)]">{extra.map((f) => select(f))}</div>
                  </details>
                )}
                {sort && (
                  <div className="col-span-2 sm:ml-auto sm:min-w-40 sm:shrink-0 sm:border-l sm:border-ink-200 sm:pl-3">
                    <label htmlFor="f-sort" className="mb-1.5 block text-meta font-medium text-ink-600">
                      Sort by
                    </label>
                    <select id="f-sort" name="sort" defaultValue={values.sort ?? ""} className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-small focus:border-brand-600 focus:outline-none">
                      {sort.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </FiltersPanel>
            <noscript>
              <p className="mt-3 text-meta text-ink-500">Choose filters, then press Search.</p>
            </noscript>
          </>
        )}
      </DirectoryForm>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3" aria-live="polite">
        {count !== undefined && noun && (
          <p className="text-small text-ink-700">
            <span className="numeral text-[1.125rem] text-ink-900">{new Intl.NumberFormat("en-IN").format(count)}</span> {count === 1 ? noun[0] : noun[1]}
            {note ? <span className="text-ink-500"> {note}</span> : null}
          </p>
        )}
        {chips.length > 0 && (
          <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.key}>
                <Link href={qs(action, values, { [c.key]: undefined, page: undefined })} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pr-2 pl-3 text-meta font-medium text-brand-800 ring-1 ring-brand-200 ring-inset hover:bg-brand-100" aria-label={`Remove filter ${c.label}`}>
                  {c.label}
                  <X className="size-3.5" aria-hidden />
                </Link>
              </li>
            ))}
            <li>
              <Link href={action} className="text-meta font-medium text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline">
                Clear all
              </Link>
            </li>
          </ul>
        )}
        <PendingSpinner className="ml-auto" />
      </div>
    </div>
  );
}

/** Results area that dims while new results load. */
export function Results({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mt-6 transition-opacity duration-200 group-data-[pending]/dir:opacity-45", className)}>{children}</div>;
}

/** Empty state with a direction, not a mood. */
export function DirectoryEmpty({ title, body, action, clearHref }: { title: string; body?: React.ReactNode; action?: React.ReactNode; clearHref?: string }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-ink-300 bg-white px-6 py-14 text-center">
      <SearchX className="mx-auto size-8 text-ink-300" aria-hidden />
      <p className="title mt-4">{title}</p>
      {body && <p className="mx-auto mt-2 max-w-md text-small text-ink-600">{body}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {clearHref && (
          <Link href={clearHref} className={buttonClass("outline")}>
            Clear filters
          </Link>
        )}
        {action}
      </div>
    </div>
  );
}
