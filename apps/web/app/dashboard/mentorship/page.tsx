import Link from "next/link";
import { mentorship } from "@ysb/core";
import { ButtonLink, Card, CardHeader, EmptyState, PageTitle, StatusBadge, fmtDate, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FSelect, FTextarea, Submit } from "@/components/form";
import { cancelSessionAction, feedbackAction, withdrawMentorAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Mentorship() {
  const actor = await requireActor();
  const list = await mentorship.menteeOverview(actor);
  return (
    <>
      <PageTitle title="Mentorship" description="Your requests and sessions. Mentors accept based on their availability." actions={<ButtonLink href="/mentors">Find a mentor</ButtonLink>} />
      {!list.length ? (
        <EmptyState title="No mentorship requests" body="Browse mentors by expertise and send a focused request." action={<ButtonLink href="/mentors">Browse mentors</ButtonLink>} />
      ) : (
        <div className="space-y-4">
          {list.map((r) => (
            <Card key={r.id}>
              <CardHeader
                title={
                  <>
                    {r.topic} · <Link href={`/mentors/${r.mentor.user.profile?.slug}`} className="text-brand-700">{r.mentor.user.profile?.fullName}</Link>
                  </>
                }
                description={`Requested ${fmtDate(r.createdAt)}`}
                action={<StatusBadge status={r.status} />}
              />
              <div className="space-y-3 px-5 py-4 text-sm">
                {r.responseNote && <p className="text-ink-700">Mentor note: {r.responseNote}</p>}
                {r.status === "PENDING" && (
                  <ActionButton action={withdrawMentorAction} fields={{ id: r.id }} variant="ghost" confirm="Withdraw request? The mentor will no longer see this request." confirmLabel="Withdraw">
                    Withdraw request
                  </ActionButton>
                )}
                {r.sessions.map((s) => (
                  <div key={s.id} className="rounded-lg border border-ink-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {fmtDateTime(s.scheduledAt)} · {s.durationMin} min · {s.channel}
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    {s.status === "SCHEDULED" && (
                      <ActionButton action={cancelSessionAction} fields={{ id: s.id }} variant="ghost" className="mt-2" confirm="Cancel this session?" confirmLabel="Cancel session">
                        Cancel session
                      </ActionButton>
                    )}
                    {s.status === "COMPLETED" && !s.rating && (
                      <ActionForm action={feedbackAction} className="mt-3 grid gap-3 sm:grid-cols-[140px_1fr_auto] sm:items-end">
                        <input type="hidden" name="id" value={s.id} />
                        <FSelect name="rating" label="Rating" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} / 5` }))} />
                        <FTextarea name="feedback" label="Feedback" rows={1} />
                        <Submit size="md" variant="outline">Give feedback</Submit>
                      </ActionForm>
                    )}
                    {s.rating && <p className="mt-2 text-ink-500">You rated this session {s.rating}/5.</p>}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
