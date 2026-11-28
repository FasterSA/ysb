import { awards, business } from "@ysb/core";
import { ButtonLink, fmtDate } from "@ysb/ui";
import { ActionForm, FCheckbox, FSelect, FTextarea, Submit } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { FormSection, NextSteps } from "@/components/form-layout";
import { Panel } from "@/components/site";
import { nominateAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export const metadata = { title: "Submit a nomination" };

export default async function Nominate({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const actor = await requireActor("/awards/nominate");
  const sp = await searchParams;
  const [p, mine] = await Promise.all([awards.currentProgramme(), business.myBusinesses(actor)]);
  const owned = mine.filter((b) => b.ownerId === actor.id);
  const open = !!p && awards.nominationsOpen(p);

  return (
    <>
      <PageHeader eyebrow={p?.title} title="Submit a nomination" body="Nominate a venture you own. You can follow its progress from your dashboard." crumbs={[{ label: "Awards", href: "/awards" }, { label: "Nominate" }]} />
      <div className="container-page grid grid-cols-1 gap-12 py-12 lg:grid-cols-12 lg:gap-14 lg:py-16">
        <div className="lg:col-span-7">
          {!open ? (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-ink-300 px-8 py-14 text-center">
              <h2 className="display-3">Nominations are closed</h2>
              <p className="mx-auto mt-3 max-w-md text-body text-ink-600">{p && new Date() < p.nominationsOpenAt ? `Nominations open on ${fmtDate(p.nominationsOpenAt)}.` : "Check the awards page for results and next year's dates."}</p>
              <ButtonLink href="/awards" variant="outline" size="lg" className="mt-8">
                Back to the awards
              </ButtonLink>
            </div>
          ) : !owned.length ? (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-ink-300 px-8 py-14 text-center">
              <h2 className="display-3">Add your venture first</h2>
              <p className="mx-auto mt-3 max-w-md text-body text-ink-600">Nominations are made for a business you own on YSB. It takes about five minutes to list one.</p>
              <ButtonLink href="/dashboard/businesses/new" size="lg" className="mt-8">
                Add a business
              </ButtonLink>
            </div>
          ) : (
            <ActionForm action={nominateAction} className="space-y-10">
              <FormSection n={1} title="Category and venture">
                <FSelect name="categoryId" label="Category" required placeholder="Choose a category" defaultValue={sp.category} options={p!.categories.map((c) => ({ value: c.id, label: c.name }))} />
                <FSelect name="businessId" label="Business" required placeholder="Select your business" options={owned.map((b) => ({ value: b.id, label: `${b.name}${b.verificationStatus === "VERIFIED" ? " (verified)" : ""}` }))} hint="Shortlisted ventures must pass business verification." />
              </FormSection>
              <FormSection n={2} title="Your case">
                <FTextarea name="statement" label="Why does this venture deserve the award?" required rows={6} hint="Explain the problem, what you built and why it matters." />
                <FTextarea name="traction" label="Traction and evidence" required rows={4} placeholder="Customers, revenue, users, partnerships…" />
                <FTextarea name="impact" label="Impact" rows={3} hint="Optional. Social, environmental or community outcomes." />
              </FormSection>
              <FormSection n={3} title="Declarations">
                <FCheckbox name="declarationAccurate" label="I confirm the information is accurate and can be verified." />
                <FCheckbox name="declarationConsent" label="I consent to YSB verifying this nomination and publishing results." description="Founders under 18 must have guardian consent." />
              </FormSection>
              <div className="border-t border-ink-200 pt-8">
                <Submit size="lg">Submit nomination</Submit>
              </div>
            </ActionForm>
          )}
        </div>
        <aside className="lg:col-span-5">
          <div className="space-y-5 lg:sticky lg:top-28">
            {p && (
              <Panel title="Eligibility">
                <p className="text-small text-ink-700">{p.eligibility}</p>
                {open && <p className="mt-4 text-small font-medium text-ink-900">Nominations close {fmtDate(p.nominationsCloseAt, { day: "numeric", month: "long", year: "numeric" })}.</p>}
              </Panel>
            )}
            <NextSteps
              title="After you submit"
              steps={["YSB checks eligibility and asks for documents if needed.", "Shortlisted ventures go through business verification.", "Assigned jury members score against the published criteria."]}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
