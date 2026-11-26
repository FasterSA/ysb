import { mentorship } from "@ysb/core";
import { Card, EmptyState, PageTitle, StatusBadge, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, Submit } from "@/components/form";
import { cancelSessionAction, completeSessionAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Sessions() {
  const actor = await requireActor();
  const o = await mentorship.mentorOverview(actor);
  const sessions = (o?.requests ?? []).flatMap((r) => r.sessions.map((s) => ({ ...s, mentee: r.mentee.profile?.fullName, topic: r.topic }))).sort((a, b) => +b.scheduledAt - +a.scheduledAt);
  return (
    <>
      <PageTitle title="Sessions" description="Session management, completion and feedback." />
      {sessions.length ? (
        <Card>
          <Table head={["When", "Founder", "Topic", "Channel", "Status", ""]} minWidth={860}>
            {sessions.map((s) => (
              <tr key={s.id}>
                <Td className="whitespace-nowrap">{fmtDateTime(s.scheduledAt)}</Td>
                <Td>{s.mentee}</Td>
                <Td className="text-ink-500">{s.topic}</Td>
                <Td className="text-ink-500">{s.channel}</Td>
                <Td>
                  <StatusBadge status={s.status} />
                  {s.rating && <span className="ml-2 text-xs text-ink-500">{s.rating}/5</span>}
                </Td>
                <Td>
                  {s.status === "SCHEDULED" && (
                    <div className="flex flex-col gap-2">
                      <ActionForm action={completeSessionAction} className="flex items-end gap-2">
                        <input type="hidden" name="id" value={s.id} />
                        <FInput name="notes" label="Private notes" className="w-40" />
                        <Submit size="sm">Complete</Submit>
                      </ActionForm>
                      <ActionButton action={cancelSessionAction} fields={{ id: s.id }} variant="ghost" confirm="Cancel this session?" confirmLabel="Cancel session">
                        Cancel
                      </ActionButton>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="No sessions yet" body="Accept a request and schedule a session." />
      )}
    </>
  );
}
