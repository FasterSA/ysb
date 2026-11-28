import { prisma } from "@ysb/db";
import { Card, CardHeader, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { opportunityStatus, saveOpportunity } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

const TYPES = ["Grant", "Fellowship", "Accelerator", "Competition", "Programme", "Scholarship", "Other"].map((v) => ({ value: v, label: v }));
type O = Awaited<ReturnType<typeof prisma.opportunity.findMany>>[number];
function Form({ o }: { o?: O }) {
  return (
    <ActionForm action={saveOpportunity} className="grid gap-3 md:grid-cols-2" onSuccessReset={!o}>
      {o && <input type="hidden" name="id" value={o.id} />}
      <FInput name="title" label="Title" required defaultValue={o?.title} />
      <FInput name="organiser" label="Organiser" required defaultValue={o?.organiser} />
      <FSelect name="type" label="Type" options={TYPES} defaultValue={o?.type ?? "Programme"} />
      <FInput name="deadline" label="Deadline" type="date" defaultValue={o?.deadline?.toISOString().slice(0, 10) ?? ""} />
      <FInput name="summary" label="Summary" required defaultValue={o?.summary} className="md:col-span-2" />
      <FTextarea name="description" label="Description (Markdown)" required rows={4} defaultValue={o?.description} className="md:col-span-2" />
      <FTextarea name="eligibility" label="Eligibility" rows={2} defaultValue={o?.eligibility ?? ""} />
      <FInput name="externalUrl" label="External application link" defaultValue={o?.externalUrl ?? ""} />
      <FCheckbox name="featured" label="Featured" defaultChecked={o?.featured} />
      <Submit size="sm">{o ? "Save" : "Create draft"}</Submit>
    </ActionForm>
  );
}
export const metadata = { title: "Opportunities" };
export default async function Opportunities() {
  await requireAdmin("opportunities.manage");
  const list = await prisma.opportunity.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageTitle title="Opportunities" description="Publishing an opportunity notifies members who opted in." />
      <Card className="mb-6"><CardHeader title="New opportunity" /><div className="p-5"><Form /></div></Card>
      <div className="space-y-3">
        {list.map((o) => (
          <details key={o.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{o.title}</span><span className="text-sm text-ink-500">{o.organiser} · {o.deadline ? `closes ${fmtDate(o.deadline)}` : "rolling"}</span>
              <span className="ml-auto"><StatusBadge status={o.status} /></span>
            </summary>
            <div className="space-y-4 border-t border-ink-100 p-5">
              <div className="flex gap-2">
                {o.status !== "PUBLISHED" ? <ActionButton action={opportunityStatus} fields={{ id: o.id, status: "PUBLISHED" }} variant="primary">Publish</ActionButton> : <ActionButton action={opportunityStatus} fields={{ id: o.id, status: "DRAFT" }}>Unpublish</ActionButton>}
                <ActionButton action={opportunityStatus} fields={{ id: o.id, status: "ARCHIVED" }} variant="ghost">Archive</ActionButton>
              </div>
              <Form o={o} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
