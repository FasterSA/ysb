import Link from "next/link";
import { mentorship, STAGE_LABEL, stages, AppError } from "@ysb/core";
import { Alert, Badge, Card, EmptyState, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionForm, FTextarea, Submit } from "@/components/form";
import { FilterBar } from "@/components/filters";
import { introRequestAction } from "@/app/actions/member";
import { getCategories } from "@/lib/geo";
import { requireActor } from "@/lib/session";

export default async function Discover({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const cats = await getCategories();
  let list: Awaited<ReturnType<typeof mentorship.investorDiscovery>> = [];
  let err = "";
  try {
    list = await mentorship.investorDiscovery(actor, sp);
  } catch (e) {
    err = e instanceof AppError ? e.message : "Unavailable";
  }
  return (
    <>
      <PageTitle title="Discover startups" description="Verified ventures that opted in to investor discovery. Founders control whether to accept introductions." />
      {err ? (
        <Alert tone="info">{err}. Complete your investor profile in Settings.</Alert>
      ) : (
        <>
          <FilterBar action="/dashboard/discover" values={sp} filters={[{ name: "category", label: "Sector", options: cats.map((c) => ({ value: c.slug, label: c.name })) }, { name: "stage", label: "Stage", options: stages.map((s) => ({ value: s, label: STAGE_LABEL[s] })) }]} />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {list.map((b) => (
              <Card key={b.id} className="p-5">
                <Link href={`/startups/${b.slug}`} className="font-semibold hover:text-brand-800">{b.name}</Link>
                <p className="text-sm text-ink-500">{b.tagline}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="outline">{b.category.name}</Badge>
                  <Badge tone="outline">{STAGE_LABEL[b.stage]}</Badge>
                  {b.district && <Badge tone="outline">{b.district.name}</Badge>}
                </div>
                {b.introductions[0] ? (
                  <p className="mt-3 text-sm">Introduction: <StatusBadge status={b.introductions[0].status} /></p>
                ) : (
                  <ActionForm action={introRequestAction} className="mt-3 space-y-2">
                    <input type="hidden" name="businessId" value={b.id} />
                    <FTextarea name="message" label="Introduce yourself" rows={2} required />
                    <Submit size="sm" variant="outline">Request introduction</Submit>
                  </ActionForm>
                )}
              </Card>
            ))}
          </div>
          {!list.length && <EmptyState className="mt-6" title="No ventures match" />}
        </>
      )}
    </>
  );
}
