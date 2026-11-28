import Link from "next/link";
import type { Metadata } from "next";
import { content, directory } from "@ysb/core";
import { ButtonLink, Pagination, cn } from "@ysb/ui";
import { Sections } from "@/components/sections";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { Heading, Monogram } from "@/components/site";
import { getGeo } from "@/lib/geo";

export const metadata: Metadata = { title: "Campus Network", description: "Entrepreneurship clubs in schools, colleges and universities across Bangladesh." };

const TYPES = ["UNIVERSITY", "COLLEGE", "SCHOOL", "MADRASAH", "POLYTECHNIC"];
const cap = (t: string) => t[0] + t.slice(1).toLowerCase();

function ClubStatus({ active, review }: { active: boolean; review: boolean }) {
  const [dot, label] = active ? ["bg-brand-500", "Active club"] : review ? ["bg-mustard-400", "Under review"] : ["bg-ink-300", "No club yet"];
  return (
    <span className="inline-flex items-center gap-1.5 text-small whitespace-nowrap text-ink-700">
      <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  );
}

export default async function Campus({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [page, geo, res] = await Promise.all([content.getPublishedPage("campus"), getGeo(), directory.searchInstitutions(sp)]);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page");
  return (
    <>
      {page && <Sections sections={page.sections} />}
      <section id="directory" className="scroll-mt-24 border-t border-ink-200 bg-paper py-16 lg:py-20" aria-labelledby="inst-dir">
        <DirectoryRoot className="container-page">
          <Heading
            id="inst-dir"
            title="Find your campus"
            body="Search institutions across all eight divisions. If there's no YSB club at yours yet, you can start one."
            action={
              <ButtonLink href="/campus/apply" size="lg">
                Start a campus club
              </ButtonLink>
            }
            className="mb-10"
          />
          <DirectoryBar
            action="/campus"
            q={sp.q}
            qPlaceholder="Search by institution name"
            values={sp}
            count={res.total}
            noun={["institution", "institutions"]}
            filters={[
              { name: "division", label: "Division", options: geo.divisions.map((d) => ({ value: d.id, label: d.name })) },
              { name: "district", label: "District", options: geo.districts.filter((d) => !sp.division || d.divisionId === sp.division).map((d) => ({ value: d.id, label: d.name })) },
              { name: "type", label: "Type", options: TYPES.map((t) => ({ value: t, label: cap(t) })) },
              { name: "clubStatus", label: "Club status", options: [{ value: "active", label: "Active club" }, { value: "review", label: "Application under review" }, { value: "none", label: "No club yet" }] },
            ]}
          />
          <Results>
            {res.items.length ? (
              <div className="overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-white">
                <table className="w-full text-left">
                  <thead className="hidden border-b border-ink-200 bg-mist/60 text-meta font-medium text-ink-600 md:table-header-group">
                    <tr>
                      <th scope="col" className="px-6 py-3 font-medium">
                        Institution
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Type
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        District
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Club
                      </th>
                      <th scope="col" className="px-6 py-3 text-right font-medium">
                        Members
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {res.items.map((i) => {
                      const members = i.clubs.reduce((a, c) => a + c._count.members, 0);
                      return (
                        <tr key={i.id} className="group relative transition-colors hover:bg-mist/50">
                          <td className="px-5 py-4 md:px-6">
                            <div className="flex items-center gap-3.5">
                              <Monogram name={i.name} className="size-10 shrink-0" rounded="rounded-lg" textClass="text-sm" />
                              <div className="min-w-0">
                                <Link href={`/campus/${i.slug}`} className="title-sm after:absolute after:inset-0 group-hover:text-brand-800">
                                  {i.name}
                                </Link>
                                <p className="mt-0.5 text-meta text-ink-500 md:hidden">
                                  {cap(i.type)}, {i.district.name}
                                </p>
                                <div className="mt-1.5 md:hidden">
                                  <ClubStatus active={i.clubs.length > 0} review={i.applications.length > 0} />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="hidden px-4 py-4 text-small text-ink-600 md:table-cell">{cap(i.type)}</td>
                          <td className="hidden px-4 py-4 text-small text-ink-600 md:table-cell">
                            {i.district.name}, {i.district.division.name}
                          </td>
                          <td className="hidden px-4 py-4 md:table-cell">
                            <ClubStatus active={i.clubs.length > 0} review={i.applications.length > 0} />
                          </td>
                          <td className="hidden px-6 py-4 text-right md:table-cell">{members ? <span className="numeral text-lg">{members}</span> : <span className="text-ink-400">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <DirectoryEmpty title="No institutions found" body="Your institution may not be listed yet. Starting a club adds it to the network." clearHref={filtered ? "/campus#directory" : undefined} action={<ButtonLink href="/campus/apply">Start a club</ButtonLink>} />
            )}
            <Pagination page={res.page} pages={res.pages} href={(p) => qs("/campus", sp, { page: p })} />
          </Results>
        </DirectoryRoot>
      </section>
    </>
  );
}
