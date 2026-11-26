import { mentorship } from "@ysb/core";
import { ButtonLink, Card, CardHeader, EmptyState, PageTitle, StatusBadge, Badge, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { respondMentorAction, scheduleSessionAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Requests() {
  const actor = await requireActor();
  const o = await mentorship.mentorOverview(actor);
  if (!o) return <EmptyState title="Set up your mentor profile first" action={<ButtonLink href="/dashboard/expertise">Mentor profile</ButtonLink>} />;
  return (
    <>
      <PageTitle title="Mentorship requests" description="Accept only what you can commit to. Declining is always okay." />
      {!o.requests.length && <EmptyState title="No requests yet" body="New requests will appear here." />}
      <div className="space-y-4">
        {o.requests
          .filter((r) => r.status === "PENDING" || r.status === "ACCEPTED")
          .map((r) => (
            <Card key={r.id}>
              <CardHeader title={`${r.mentee.profile?.fullName} — ${r.topic}`} description={`${r.mentee.profile?.headline ?? ""} · ${fmtDate(r.createdAt)}`} action={<StatusBadge status={r.status} />} />
              <div className="space-y-4 px-5 py-4 text-sm">
                {r.mentee.profile?.isMinor && <Badge tone="amber">Under 18 — use approved video channels or a public venue</Badge>}
                <p className="whitespace-pre-line text-ink-700">{r.message}</p>
                {r.status === "PENDING" ? (
                  <div className="flex flex-wrap gap-2">
                    <ActionButton action={respondMentorAction} fields={{ id: r.id, accept: "1" }} variant="primary" size="md">
                      Accept
                    </ActionButton>
                    <ActionButton action={respondMentorAction} fields={{ id: r.id, accept: "0", note: "Thank you for reaching out — I can't take this on right now." }} size="md" confirm="Decline this request? The founder is notified politely." confirmLabel="Decline">
                      Decline
                    </ActionButton>
                  </div>
                ) : (
                  <ActionForm action={scheduleSessionAction} className="grid gap-3 border-t border-ink-100 pt-4 md:grid-cols-4 md:items-end">
                    <input type="hidden" name="requestId" value={r.id} />
                    <FInput name="scheduledAt" label="Date & time" type="datetime-local" required />
                    <FSelect name="durationMin" label="Duration" options={[30, 45, 60, 90].map((n) => ({ value: String(n), label: `${n} min` }))} defaultValue="45" />
                    <FSelect name="channel" label="Channel" options={["Google Meet", "Zoom", "Microsoft Teams", "Phone", "In person (public venue)"].map((v) => ({ value: v, label: v }))} />
                    <Submit size="md">Schedule session</Submit>
                  </ActionForm>
                )}
              </div>
            </Card>
          ))}
      </div>
    </>
  );
}
