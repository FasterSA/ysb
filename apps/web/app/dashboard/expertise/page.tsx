import { prisma } from "@ysb/db";
import { Alert, Card, CardHeader, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, Submit } from "@/components/form";
import { availabilityAction, mentorProfileAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Expertise() {
  const actor = await requireActor();
  const m = await prisma.mentor.findUnique({ where: { userId: actor.id } });
  return (
    <>
      <PageTitle title="Public profile & expertise" description="What founders see in the mentor directory." />
      {m && (
        <Alert className="mb-6">
          Status: <StatusBadge status={m.approvalStatus} />
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <Card className="p-6">
          <ActionForm action={mentorProfileAction} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <FInput name="title" label="Current title" required defaultValue={m?.title} />
              <FInput name="organisation" label="Organisation" defaultValue={m?.organisation ?? ""} />
              <FInput name="expertise" label="Expertise" hint="Comma separated, e.g. Pricing, Go-to-market" required defaultValue={m?.expertise.join(", ")} className="md:col-span-2" />
              <FInput name="sectors" label="Sectors" hint="Comma separated" defaultValue={m?.sectors.join(", ")} className="md:col-span-2" />
              <FInput name="yearsExperience" label="Years of experience" type="number" min={0} defaultValue={m?.yearsExperience ?? ""} />
              <FInput name="monthlyCapacity" label="Mentees per month" type="number" min={0} max={20} defaultValue={m?.monthlyCapacity ?? 2} />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Preferred startup stages</legend>
              <div className="flex flex-wrap gap-4">
                {[["IDEA", "Idea"], ["VALIDATION", "Validation"], ["EARLY", "Early"], ["GROWTH", "Growth"], ["ESTABLISHED", "Established"]].map(([v, l]) => (
                  <FCheckbox key={v} name="stages" value={v} label={l} defaultChecked={m?.preferredStages.includes(v as "IDEA")} />
                ))}
              </div>
            </fieldset>
            <Submit>{m ? "Save profile" : "Submit mentor application"}</Submit>
          </ActionForm>
        </Card>
        {m && (
          <Card className="h-fit">
            <CardHeader title="Availability" />
            <ActionForm action={availabilityAction} className="space-y-3 p-5">
              <FSelect name="availability" label="I am…" options={[{ value: "open", label: "Accepting requests" }, { value: "limited", label: "Limited availability" }, { value: "closed", label: "Not accepting now" }]} defaultValue={m.availability} />
              <Submit size="sm">Update</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
