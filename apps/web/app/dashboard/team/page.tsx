import { business } from "@ysb/core";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, Submit } from "@/components/form";
import { addTeamAction, removeTeamAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Team() {
  const actor = await requireActor();
  const list = (await business.myBusinesses(actor)).filter((b) => b.ownerId === actor.id);
  return (
    <>
      <PageTitle title="Team members" description="Manage founders and team across all your businesses." />
      {!list.length && <EmptyState title="Add a business to manage its team" action={<ButtonLink href="/dashboard/businesses/new">Add business</ButtonLink>} />}
      <div className="space-y-6">
        {list.map((b) => (
          <Card key={b.id}>
            <CardHeader title={b.name} />
            <ul className="divide-y divide-ink-100">
              {b.team.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <span className="font-medium">{t.name}</span> <span className="text-ink-500">· {t.role}</span> {t.isFounder && <Badge tone="outline">Founder</Badge>}
                  </span>
                  {t.userId !== actor.id && (
                    <ActionButton action={removeTeamAction} fields={{ id: t.id }} variant="ghost" confirm={`Remove ${t.name} from ${b.name}?`} confirmLabel="Remove">
                      Remove
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
            <ActionForm action={addTeamAction} className="grid gap-3 border-t border-ink-100 p-5 md:grid-cols-[1fr_1fr_auto_auto] md:items-end" onSuccessReset>
              <input type="hidden" name="businessId" value={b.id} />
              <FInput name="name" label="Name" required />
              <FInput name="role" label="Role" required />
              <FCheckbox name="isFounder" label="Co-founder" className="pb-2" />
              <Submit size="md" variant="outline">
                Add member
              </Submit>
            </ActionForm>
          </Card>
        ))}
      </div>
    </>
  );
}
