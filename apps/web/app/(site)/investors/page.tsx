import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { directory, STAGE_LABEL, stages } from "@ysb/core";
import { ButtonLink, Pagination } from "@ysb/ui";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { Chip, Portrait } from "@/components/site";
import { getCategories } from "@/lib/geo";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Investor Network", description: "Approved investors who back young founders. Founders decide on every introduction." };

const PRINCIPLES = ["Founders decide whether to accept any introduction.", "Contact details are never shown publicly.", "YSB doesn't promise or broker investment."];

export default async function Investors({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [actor, cats] = await Promise.all([getActor(), getCategories()]);
  const res = await directory.searchInvestors(actor, sp);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page");
  return (
    <>
      <PageHeader
        eyebrow="YSB Investor Network"
        title="Approved investors who back young founders."
        body="Investors discover verified ventures that choose to be found, and request introductions through the platform."
        crumbs={[{ label: "Investors" }]}
        aside={
          <ul className="space-y-3 border-t border-ink-200 pt-6 text-small text-ink-700 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            {PRINCIPLES.map((p) => (
              <li key={p} className="flex gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        }
      >
        <ButtonLink href={actor ? "/dashboard/settings#investor" : "/register?as=investor"} variant="outline" size="lg">
          Apply as an investor
        </ButtonLink>
      </PageHeader>
      <div className="container-page py-10 lg:py-12">
        {!actor ? (
          <div className="mx-auto max-w-xl rounded-[var(--radius-panel)] border border-ink-200 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-mist">
              <Lock className="size-5 text-brand-700" aria-hidden />
            </span>
            <h2 className="title mt-5">The investor directory is for members</h2>
            <p className="mx-auto mt-2 max-w-sm text-small text-ink-600">Log in to see approved investors, their sectors and the stages they back. Membership is free.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/login?next=/investors">Log in</ButtonLink>
              <ButtonLink href="/register" variant="outline">
                Join YSB
              </ButtonLink>
            </div>
          </div>
        ) : (
          <DirectoryRoot>
            <DirectoryBar action="/investors" values={sp} count={res.total} noun={["investor", "investors"]} filters={[{ name: "sector", label: "Sector", options: cats.map((c) => ({ value: c.name, label: c.name })) }, { name: "stage", label: "Stage", options: stages.map((s) => ({ value: s, label: STAGE_LABEL[s] })) }]} />
            <Results>
              {res.items.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {res.items.map((i) => {
                    const name = i.user.profile?.fullName ?? "Investor";
                    return (
                      <article key={i.id} className="flex flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-5">
                        <div className="flex items-center gap-4">
                          <Portrait name={name} src={mediaUrl(i.user.profile?.photoKey)} className="size-14 shrink-0" rounded="rounded-full" textClass="text-lg" />
                          <div className="min-w-0">
                            <h3 className="title-sm">{name}</h3>
                            <p className="text-small text-ink-600">
                              {i.investorType}
                              {i.firmName ? `, ${i.firmName}` : ""}
                            </p>
                          </div>
                        </div>
                        {i.thesis && <p className="mt-4 text-small text-ink-700">{i.thesis}</p>}
                        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                          {i.sectors.map((s) => (
                            <Chip key={s} tone="mist">
                              {s}
                            </Chip>
                          ))}
                          {i.stages.map((s) => (
                            <Chip key={s} tone="line">
                              {STAGE_LABEL[s]}
                            </Chip>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <DirectoryEmpty title={filtered ? "No investors match" : "No investors listed yet"} body={filtered ? "Try another sector or stage." : "Approved investors appear here."} clearHref={filtered ? "/investors" : undefined} />
              )}
              <Pagination page={res.page} pages={res.pages} href={(p) => qs("/investors", sp, { page: p })} />
            </Results>
          </DirectoryRoot>
        )}
      </div>
    </>
  );
}
