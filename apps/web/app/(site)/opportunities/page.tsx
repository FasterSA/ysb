import Link from "next/link";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { learning } from "@ysb/core";
import { Pagination, cn, fmtDate } from "@ysb/ui";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { Chip, daysUntil } from "@/components/site";

export const metadata: Metadata = { title: "Opportunities", description: "Grants, fellowships, accelerators and competitions for young founders." };

const TYPES = ["Grant", "Fellowship", "Accelerator", "Competition", "Programme", "Scholarship", "Other"];

export default async function Opportunities({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const res = await learning.listOpportunities(sp);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page");
  return (
    <>
      <PageHeader eyebrow="Opportunities" title="Grants, fellowships, accelerators and competitions." body="Open calls from partner organisations, sorted by deadline. Apply on the organiser's page, or through YSB where the listing allows it." crumbs={[{ label: "Opportunities" }]} />
      <DirectoryRoot className="container-page py-10 lg:py-12">
        <p className="mb-6 flex items-start gap-3 rounded-[var(--radius-card)] bg-mustard-50 px-4 py-3 text-small text-mustard-800 ring-1 ring-mustard-200 ring-inset">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-semibold">Listings come from partner organisations.</strong> YSB doesn&apos;t guarantee funding, investment or selection. Check eligibility on the organiser&apos;s own page.
          </span>
        </p>
        <DirectoryBar
          action="/opportunities"
          q={sp.q}
          qPlaceholder="Search opportunities"
          values={sp}
          count={res.total}
          noun={["opportunity", "opportunities"]}
          filters={[
            { name: "type", label: "Type", options: TYPES.map((v) => ({ value: v, label: v })) },
            { name: "open", label: "Status", options: [{ value: "all", label: "Include closed" }] },
          ]}
        />
        <Results>
          {res.items.length ? (
            <ul className="divide-y divide-ink-200 overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-white">
              {res.items.map((o) => {
                const days = daysUntil(o.deadline);
                const closed = days !== null && days < 0;
                return (
                  <li key={o.id} className="group relative grid gap-3 px-5 py-5 transition-colors hover:bg-mist/50 sm:grid-cols-[1fr_11rem] sm:gap-8 sm:px-6">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <Chip tone={o.type === "Competition" ? "mustard" : "brand"}>{o.type}</Chip>
                        <span className="text-meta text-ink-500">{o.organiser}</span>
                      </p>
                      <h3 className="title-sm mt-2">
                        <Link href={`/opportunities/${o.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
                          {o.title}
                        </Link>
                      </h3>
                      <p className="mt-1 line-clamp-2 text-small text-ink-600">{o.summary}</p>
                    </div>
                    <div className="sm:text-right">
                      {o.deadline ? (
                        <>
                          <p className={cn("text-small font-medium", closed ? "text-ink-400" : days! <= 7 ? "text-signal" : "text-ink-900")}>{closed ? "Closed" : days === 0 ? "Closes today" : days! <= 7 ? `${days} day${days === 1 ? "" : "s"} left` : `Closes ${fmtDate(o.deadline, { day: "numeric", month: "short" })}`}</p>
                          <p className="text-meta text-ink-500">{fmtDate(o.deadline)}</p>
                        </>
                      ) : (
                        <p className="text-small text-ink-600">Rolling deadline</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <DirectoryEmpty title={filtered ? "No opportunities match" : "No open opportunities right now"} body={filtered ? "Try another type, or include closed listings." : "New calls are added as partners publish them."} clearHref={filtered ? "/opportunities" : undefined} />
          )}
          <Pagination page={res.page} pages={res.pages} href={(p) => qs("/opportunities", sp, { page: p })} />
        </Results>
      </DirectoryRoot>
    </>
  );
}
