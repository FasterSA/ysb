import type { Metadata } from "next";
import { prisma } from "@ysb/db";
import { directory, STAGE_LABEL, stages } from "@ysb/core";
import { ButtonLink, Pagination } from "@ysb/ui";
import { MentorCard } from "@/components/cards";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { getActor } from "@/lib/session";

export const metadata: Metadata = { title: "Mentors", description: "Request time from experienced operators. Mentors control their own availability." };

const STEPS = [
  ["Choose a mentor", "Filter by expertise and the stage your venture is at."],
  ["Explain what you need", "One specific problem gets a better answer than a general request."],
  ["Meet and follow up", "Mentors accept on their own schedule. Sessions and feedback live in your dashboard."],
];

export default async function Mentors({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [res, actor] = await Promise.all([directory.searchMentors(sp), getActor()]);
  const exp = await prisma.$queryRaw<{ x: string }[]>`SELECT DISTINCT unnest(expertise) AS x FROM "Mentor" WHERE "approvalStatus" = 'APPROVED' ORDER BY 1`;
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page" && k !== "sort");
  return (
    <>
      <PageHeader
        eyebrow="YSB Mentorship"
        title="Learn from people who've done it."
        body="Request time from experienced operators. Mentors control their own availability, and sessions happen through approved channels."
        crumbs={[{ label: "Mentors" }]}
        aside={
          <ol className="space-y-4 border-t border-ink-200 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            {STEPS.map(([t, b], i) => (
              <li key={t} className="flex gap-3">
                <span className="numeral flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-small text-brand-700 ring-1 ring-brand-200">{i + 1}</span>
                <span>
                  <span className="block text-small font-semibold">{t}</span>
                  <span className="block text-meta text-ink-600">{b}</span>
                </span>
              </li>
            ))}
          </ol>
        }
      >
        <ButtonLink href={actor ? "/dashboard/expertise" : "/register?as=mentor"} variant="outline" size="lg">
          Become a mentor
        </ButtonLink>
      </PageHeader>
      <DirectoryRoot className="container-page py-10 lg:py-12">
        <DirectoryBar
          action="/mentors"
          q={sp.q}
          qPlaceholder="Search by name, expertise or organisation"
          values={sp}
          count={res.total}
          noun={["mentor", "mentors"]}
          filters={[
            { name: "expertise", label: "Expertise", options: exp.map((e) => ({ value: e.x, label: e.x })) },
            { name: "stage", label: "Preferred stage", options: stages.map((s) => ({ value: s, label: STAGE_LABEL[s] })) },
            { name: "availability", label: "Availability", options: [{ value: "open", label: "Accepting requests" }, { value: "limited", label: "Limited availability" }, { value: "closed", label: "Not accepting now" }] },
          ]}
        />
        <Results>
          {res.items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {res.items.map((m) => (
                <MentorCard key={m.id} m={m} />
              ))}
            </div>
          ) : (
            <DirectoryEmpty title={filtered ? "No mentors match" : "No mentors listed yet"} body={filtered ? "Try another expertise or clear the filters." : "Approved mentors appear here."} clearHref={filtered ? "/mentors" : undefined} />
          )}
          <Pagination page={res.page} pages={res.pages} href={(p) => qs("/mentors", sp, { page: p })} />
        </Results>
      </DirectoryRoot>
    </>
  );
}
