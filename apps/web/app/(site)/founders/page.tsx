import Link from "next/link";
import type { Metadata } from "next";
import { directory, FOUNDER_TYPES, STAGE_LABEL, stages } from "@ysb/core";
import { ButtonLink, Pagination } from "@ysb/ui";
import { FounderCard } from "@/components/cards";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { getCategories, getGeo } from "@/lib/geo";
import { getActor } from "@/lib/session";

export const metadata: Metadata = { title: "Founder Directory", description: "Search young founders across all 8 divisions and 64 districts of Bangladesh." };

export default async function Founders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [actor, geo, cats] = await Promise.all([getActor(), getGeo(), getCategories()]);
  const res = await directory.searchFounders(actor, sp);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page" && k !== "sort");
  return (
    <>
      <PageHeader eyebrow="Founder Directory" title="Find young founders across Bangladesh." body="Search by district, sector, stage or skill. Founders choose what they share; contact details are never public." crumbs={[{ label: "Founders" }]}>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={actor ? "/dashboard/profile" : "/register?as=founder"} size="lg">
            {actor ? "Edit your founder profile" : "Create your founder profile"}
          </ButtonLink>
          <ButtonLink href="/startups" size="lg" variant="outline">
            Browse startups
          </ButtonLink>
        </div>
      </PageHeader>
      <DirectoryRoot className="container-page py-10 lg:py-12">
        <DirectoryBar
          action="/founders"
          q={sp.q}
          qPlaceholder="Search by name, skill or district"
          values={sp}
          count={res.total}
          noun={["founder", "founders"]}
          note={
            !actor ? (
              <>
                <span aria-hidden>·</span>{" "}
                <Link href="/login?next=/founders" className="text-brand-700 link-underline">
                  Log in
                </Link>{" "}
                to see members-only profiles
              </>
            ) : null
          }
          filters={[
            { name: "division", label: "Division", options: geo.divisions.map((d) => ({ value: d.id, label: d.name })) },
            { name: "district", label: "District", options: geo.districts.filter((d) => !sp.division || d.divisionId === sp.division).map((d) => ({ value: d.id, label: d.name })) },
            { name: "industry", label: "Industry", options: cats.map((c) => ({ value: c.slug, label: c.name })) },
            { name: "stage", label: "Venture stage", options: stages.map((s) => ({ value: s, label: STAGE_LABEL[s] })) },
            { name: "founderType", label: "Founder type", options: FOUNDER_TYPES.map((t) => ({ value: t, label: t })) },
            { name: "availability", label: "Availability", options: [{ value: "open", label: "Open to connect" }, { value: "limited", label: "Limited" }, { value: "closed", label: "Not available" }] },
            { name: "verified", label: "Verification", options: [{ value: "1", label: "Verified only" }] },
            { name: "cofounder", label: "Co-founder", options: [{ value: "1", label: "Open to co-founding" }] },
          ]}
          sort={[{ value: "", label: "Relevance" }, { value: "newest", label: "Newest" }, { value: "name", label: "Name A–Z" }]}
        />
        <Results>
          {res.items.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
              {res.items.map((f) => (
                <FounderCard key={f.slug} f={f} />
              ))}
            </div>
          ) : (
            <DirectoryEmpty
              title={filtered ? "No founders match these filters" : "No founders listed yet"}
              body={filtered ? "Try removing a filter, or search for a district, sector or skill instead of a name." : "Founder profiles appear here once members publish them."}
              clearHref={filtered ? "/founders" : undefined}
              action={!filtered ? <ButtonLink href="/register?as=founder">Create the first profile</ButtonLink> : undefined}
            />
          )}
          <Pagination page={res.page} pages={res.pages} href={(p) => qs("/founders", sp, { page: p })} />
        </Results>
      </DirectoryRoot>
    </>
  );
}
