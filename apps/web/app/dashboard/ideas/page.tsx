import { campus, STAGE_LABEL } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { deleteIdeaAction, ideaAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Ideas() {
  const actor = await requireActor();
  const ideas = await campus.myIdeas(actor);
  return (
    <>
      <PageTitle title="Startup ideas" description="Log ideas, refine them and bring the best to your club's Startup Market." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {ideas.map((i) => (
            <Card key={i.id}>
              <CardHeader title={i.title} description={`${fmtDate(i.createdAt)} · ${i.clubId ? "Shared with your club" : "Private"}`} action={<Badge tone="outline">{STAGE_LABEL[i.stage]}</Badge>} />
              <div className="grid gap-4 px-5 py-4 text-sm md:grid-cols-2">
                <div>
                  <p className="text-ink-500">Problem</p>
                  <p>{i.problem}</p>
                </div>
                <div>
                  <p className="text-ink-500">Solution</p>
                  <p>{i.solution}</p>
                </div>
              </div>
              <div className="border-t border-ink-100 px-5 py-3">
                <ActionButton action={deleteIdeaAction} fields={{ id: i.id }} variant="ghost" confirm="Delete this idea?" confirmLabel="Delete">
                  Delete idea
                </ActionButton>
              </div>
            </Card>
          ))}
          {!ideas.length && <EmptyState title="No ideas yet" body="Write down a problem you've noticed and how you'd solve it." />}
        </div>
        <Card className="h-fit">
          <CardHeader title="Log a startup idea" />
          <ActionForm action={ideaAction} className="space-y-4 p-5" onSuccessReset>
            <FInput name="title" label="Idea title" required />
            <FTextarea name="problem" label="Problem" required rows={3} />
            <FTextarea name="solution" label="Solution" required rows={3} />
            <FSelect name="stage" label="Stage" options={[{ value: "IDEA", label: "Idea" }, { value: "VALIDATION", label: "Validation" }]} />
            <Submit>Save idea</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
