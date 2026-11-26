import Link from "next/link";
import { awards, STAGE_LABEL, type Criterion } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionForm, FInput, FTextarea } from "@/components/form";
import { juryCoiAction, juryScoreAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Jury() {
  const actor = await requireActor();
  if (!actor.permissions.has("jury.score")) return <EmptyState title="Jury workspace is for appointed jury members" />;
  const list = await awards.juryAssignments(actor);
  return (
    <>
      <PageTitle title="Assigned nominations" description="Declare conflicts of interest first. Submitted scores are locked and can't be changed." />
      {!list.length && <EmptyState title="No nominations assigned yet" />}
      <div className="space-y-6">
        {list.map((a) => {
          const n = a.nomination;
          const criteria = (n.category.criteria as unknown as Criterion[]) ?? [];
          const scores = (a.score?.scores ?? {}) as Record<string, number>;
          const locked = !!a.score?.lockedAt;
          return (
            <Card key={a.id}>
              <CardHeader title={<>{n.business.name} · <span className="text-ink-500">{n.category.name}</span></>} description={`${STAGE_LABEL[n.business.stage]}${n.business.foundedYear ? ` · founded ${n.business.foundedYear}` : ""}${n.business.district ? ` · ${n.business.district.name}` : ""}`} action={locked ? <Badge tone="green">Score locked · {a.score!.total}/100</Badge> : a.hasConflict ? <Badge tone="red">Conflict declared</Badge> : <StatusBadge status={a.coiDeclared ? "IN_PROGRESS" : "PENDING"} />} />
              <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
                <div className="space-y-3 text-sm">
                  <p className="text-ink-700">{n.business.description}</p>
                  <div><p className="font-medium">Statement</p><p className="text-ink-700">{n.statement}</p></div>
                  <div><p className="font-medium">Traction</p><p className="text-ink-700">{n.traction}</p></div>
                  {n.impact && <div><p className="font-medium">Impact</p><p className="text-ink-700">{n.impact}</p></div>}
                  <Link href={`/startups/${n.business.slug}`} target="_blank" className="text-brand-700">Public profile ↗</Link>
                </div>
                <div>
                  {!a.coiDeclared ? (
                    <ActionForm action={juryCoiAction} className="space-y-3">
                      <input type="hidden" name="id" value={a.id} />
                      <Alert tone="warning" title="Conflict-of-interest declaration">Do you have any personal, financial or professional relationship with this venture or its founders?</Alert>
                      <FTextarea name="note" label="Details (if any)" rows={2} />
                      <div className="flex gap-2">
                        <button name="conflict" value="0" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white">No conflict — continue</button>
                        <button name="conflict" value="1" className="h-9 rounded-lg border border-ink-300 px-3 text-sm">I have a conflict</button>
                      </div>
                    </ActionForm>
                  ) : a.hasConflict ? (
                    <Alert>You declared a conflict. The awards team will reassign this nomination.</Alert>
                  ) : (
                    <ActionForm action={juryScoreAction} className="space-y-3">
                      <input type="hidden" name="id" value={a.id} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        {criteria.map((c) => (
                          <FInput key={c.key} name={`score_${c.key}`} label={`${c.label} (${c.weight}%)`} type="number" min={1} max={10} step={1} defaultValue={scores[c.key] ?? ""} disabled={locked} hint="1–10" />
                        ))}
                      </div>
                      <FTextarea name="comment" label="Comment for the awards committee" rows={3} defaultValue={a.score?.comment ?? ""} disabled={locked} />
                      {!locked && (
                        <div className="flex gap-2">
                          <button name="submit" value="0" className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">Save draft</button>
                          <button name="submit" value="1" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">Submit & lock score</button>
                        </div>
                      )}
                    </ActionForm>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
