import { ButtonLink } from "@ysb/ui";
import { PageHeader } from "@/components/page-header";
import { NextSteps } from "@/components/form-layout";
import { Panel } from "@/components/site";
import { getActor } from "@/lib/session";
import { getGeo } from "@/lib/geo";
import { CampusApplyForm } from "./form";

export const metadata = { title: "Start a campus club" };

export default async function CampusApply() {
  const [actor, geo] = await Promise.all([getActor(), getGeo()]);
  return (
    <>
      <PageHeader eyebrow="Campus Network" title="Start a YSB club on your campus" body="A student organiser and a faculty advisor apply together. District coordinators review every application." crumbs={[{ label: "Campus Network", href: "/campus" }, { label: "Apply" }]} />
      <div className="container-page grid grid-cols-1 gap-12 py-12 lg:grid-cols-12 lg:gap-14 lg:py-16">
        <div className="lg:col-span-7">
          {actor ? (
            <CampusApplyForm divisions={geo.divisions.map((d) => ({ id: d.id, name: d.name, districts: d.districts.map((x) => ({ id: x.id, name: x.name })) }))} organiserName={actor.name} />
          ) : (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-ink-300 px-8 py-14 text-center">
              <h2 className="display-3">Log in to apply</h2>
              <p className="mx-auto mt-3 max-w-md text-body text-ink-600">The organiser needs a YSB account so we can set up the club dashboard once it is approved.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/login?next=/campus/apply" size="lg">
                  Log in
                </ButtonLink>
                <ButtonLink href="/register" variant="outline" size="lg">
                  Create an account
                </ButtonLink>
              </div>
            </div>
          )}
        </div>
        <aside className="lg:col-span-5">
          <div className="space-y-5 lg:sticky lg:top-28">
            <Panel title="Before you start">
              <ul className="space-y-3 text-small text-ink-700">
                <li>A faculty advisor who has agreed to support the club.</li>
                <li>For schools: approval from the institution and a named safeguarding lead.</li>
                <li>A short plan for the club&apos;s first activities.</li>
              </ul>
            </Panel>
            <NextSteps title="What happens next" steps={["Your district coordinator reviews the application.", "We confirm consent with the faculty advisor.", "Once approved, the club dashboard opens for members, events and Startup Markets."]} />
          </div>
        </aside>
      </div>
    </>
  );
}
