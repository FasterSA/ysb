import Link from "next/link";
import type { Metadata } from "next";
import { directory, STAGE_LABEL, stages } from "@ysb/core";
import { ButtonLink, Pagination, VerifiedMark } from "@ysb/ui";
import { StartupCard } from "@/components/cards";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { getCategories, getGeo } from "@/lib/geo";

export const metadata: Metadata = { title: "Startup Directory", description: "A national directory of youth-led startups and businesses in Bangladesh." };

export default async function Startups({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [geo, cats, res] = await Promise.all([getGeo(), getCategories(), directory.searchStartups(sp)]);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page" && k !== "sort");
  return (
    <>
      <PageHeader eyebrow="Startup & Business Directory" title="Youth-led ventures, from idea stage to established." body="Search by sector, stage and district. Founders list their own ventures; YSB checks documents before a venture is marked verified." crumbs={[{ label: "Startups" }]}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <ButtonLink href="/dashboard/businesses/new" size="lg">
            Register your startup
          </ButtonLink>
          <Link href="/trust" className="inline-flex items-center gap-1.5 text-small font-medium text-ink-700 hover:text-ink-900">
            <VerifiedMark /> <span className="link-underline">What the verified badge means</span>
          </Link>
        </div>
      </PageHeader>
      <DirectoryRoot className="container-page py-10 lg:py-12">
        <DirectoryBar
          action="/startups"
          q={sp.q}
          qPlaceholder="Search by name, product or industry"
          values={sp}
          count={res.total}
          noun={["venture", "ventures"]}
          filters={[
            { name: "category", label: "Category", options: cats.map((c) => ({ value: c.slug, label: c.name })) },
            { name: "stage", label: "Stage", options: stages.map((s) => ({ value: s, label: STAGE_LABEL[s] })) },
            { name: "division", label: "Division", options: geo.divisions.map((d) => ({ value: d.id, label: d.name })) },
            { name: "district", label: "District", options: geo.districts.filter((d) => !sp.division || d.divisionId === sp.division).map((d) => ({ value: d.id, label: d.name })) },
            { name: "verified", label: "Verification", options: [{ value: "1", label: "Verified only" }] },
          ]}
          sort={[{ value: "", label: "Featured" }, { value: "newest", label: "Newest" }, { value: "founded", label: "Recently founded" }, { value: "name", label: "Name A–Z" }]}
        />
        <Results>
          {res.items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {res.items.map((b) => (
                <StartupCard key={b.slug} b={b} />
              ))}
            </div>
          ) : (
            <DirectoryEmpty
              title={filtered ? "No ventures match these filters" : "No ventures listed yet"}
              body={filtered ? "Try a broader search, or remove the district or stage filter." : "Ventures appear here once their founders publish them."}
              clearHref={filtered ? "/startups" : undefined}
              action={<ButtonLink href="/dashboard/businesses/new">Register your startup</ButtonLink>}
            />
          )}
          <Pagination page={res.page} pages={res.pages} href={(p) => qs("/startups", sp, { page: p })} />
        </Results>
      </DirectoryRoot>
    </>
  );
}
