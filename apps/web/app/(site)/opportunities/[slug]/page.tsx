import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { learning } from "@ysb/core";
import { prisma } from "@ysb/db";
import { Alert, ButtonLink, Markdown, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { Panel, daysUntil } from "@/components/site";
import { saveItemAction, trackOpportunityAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const o = await learning.getOpportunity((await params).slug);
  return o ? { title: o.title, description: o.summary } : {};
}

export default async function Opportunity({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const o = await learning.getOpportunity(slug);
  if (!o) notFound();
  const actor = await getActor();
  const path = `/opportunities/${slug}`;
  const [saved, app] = actor
    ? await Promise.all([prisma.savedItem.findUnique({ where: { userId_itemType_itemId: { userId: actor.id, itemType: "OPPORTUNITY", itemId: o.id } } }), prisma.opportunityApplication.findUnique({ where: { opportunityId_userId: { opportunityId: o.id, userId: actor.id } } })])
    : [null, null];
  const closed = !!o.deadline && o.deadline < new Date();
  const days = daysUntil(o.deadline);
  return (
    <>
      <PageHeader
        eyebrow={o.type}
        title={o.title}
        body={o.summary}
        crumbs={[{ label: "Opportunities", href: "/opportunities" }, { label: o.title }]}
        aside={
          <div className="border-t border-ink-200 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <p className="text-small text-ink-600">Organised by</p>
            <p className="title-sm mt-0.5">{o.organiser}</p>
            <p className="mt-5 text-small text-ink-600">Deadline</p>
            <p className="title-sm mt-0.5">{o.deadline ? fmtDate(o.deadline, { day: "numeric", month: "long", year: "numeric" }) : "Rolling applications"}</p>
            {!closed && days !== null && days <= 14 && <p className="mt-1 text-small font-medium text-signal">{days <= 0 ? "Closes today" : `${days} day${days === 1 ? "" : "s"} left`}</p>}
          </div>
        }
      />
      <div className="container-page grid grid-cols-1 gap-10 py-12 lg:grid-cols-12 lg:gap-12">
        <article className="space-y-10 lg:col-span-8">
          <section>
            <h2 className="title mb-2">About this opportunity</h2>
            <Markdown source={o.description} className="prose-ysb max-w-[44rem] text-body" />
          </section>
          {o.eligibility && (
            <section className="rounded-[var(--radius-panel)] bg-mist p-6 sm:p-8">
              <h2 className="title">Who can apply</h2>
              <p className="mt-3 max-w-[42rem] text-body text-ink-700">{o.eligibility}</p>
            </section>
          )}
          <p className="text-small text-ink-500">YSB lists this opportunity on behalf of its organiser and doesn&apos;t guarantee funding or selection.</p>
        </article>
        <aside className="lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-28">
            <Panel title="Apply">
              <div className="space-y-4">
                {closed ? (
                  <Alert tone="info">Applications closed on {fmtDate(o.deadline)}.</Alert>
                ) : o.externalUrl ? (
                  <a href={o.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 text-[15px] font-medium text-white hover:bg-brand-700">
                    Apply on the organiser&apos;s site <ExternalLink className="size-4" aria-hidden />
                  </a>
                ) : (
                  <p className="text-small text-ink-600">See the description for how to apply.</p>
                )}
                {!actor && (
                  <ButtonLink href={`/login?next=${path}`} variant="outline" className="w-full">
                    Log in to save and track
                  </ButtonLink>
                )}
              </div>
            </Panel>
            {actor && (
              <Panel title="Your tracker" description="Keep a private note of where your application stands.">
                <div className="space-y-4">
                  {app && (
                    <p className="text-small">
                      Status: <StatusBadge status={app.status.toUpperCase()} />
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {["applied", "in_review", "accepted", "rejected"].map((s) => (
                      <ActionButton key={s} action={trackOpportunityAction} fields={{ id: o.id, status: s, path }} variant={app?.status === s ? "primary" : "outline"}>
                        {s === "in_review" ? "In review" : s[0].toUpperCase() + s.slice(1)}
                      </ActionButton>
                    ))}
                  </div>
                  <div className="border-t border-ink-100 pt-4">
                    <ActionButton action={saveItemAction} fields={{ type: "OPPORTUNITY", itemId: o.id, path }} variant="ghost">
                      {saved ? "Saved (remove)" : "Save for later"}
                    </ActionButton>
                  </div>
                </div>
              </Panel>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
