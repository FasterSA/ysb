import Link from "next/link";
import QRCode from "qrcode";
import { events } from "@ysb/core";
import { ButtonLink, Card, EmptyState, PageTitle, StatusBadge, Tabs, fmtDateTime } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { cancelEventAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function MyEvents({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await requireActor();
  const tab = (await searchParams).tab === "past" ? "past" : "upcoming";
  const regs = await events.myRegistrations(actor);
  const now = new Date();
  const list = regs.filter((r) => (tab === "past" ? (r.event.endsAt ?? r.event.startsAt) < now : (r.event.endsAt ?? r.event.startsAt) >= now));
  const qrs = await Promise.all(list.map((r) => (r.status === "CONFIRMED" ? QRCode.toString(r.ticketCode, { type: "svg", margin: 0, width: 120 }) : Promise.resolve(""))));
  return (
    <>
      <PageTitle title="Events" description="Your registrations and QR tickets. Show the QR code at check-in." actions={<ButtonLink href="/events">Browse events</ButtonLink>} />
      <Tabs current={tab} tabs={[{ key: "upcoming", label: "Upcoming", href: "?tab=upcoming" }, { key: "past", label: "Past", href: "?tab=past" }]} />
      {list.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((r, i) => (
            <Card key={r.id} className="flex gap-4 p-5">
              {qrs[i] ? <div className="size-[120px] shrink-0" aria-label={`QR ticket ${r.ticketCode}`} role="img" dangerouslySetInnerHTML={{ __html: qrs[i] }} /> : null}
              <div className="min-w-0 flex-1 text-sm">
                <Link href={`/events/${r.event.slug}`} className="font-semibold hover:text-brand-800">
                  {r.event.title}
                </Link>
                <p className="mt-1 text-ink-500">{fmtDateTime(r.event.startsAt)}</p>
                <p className="text-ink-500">{r.event.venue}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === "WAITLISTED" && <span className="text-xs text-ink-500">#{r.waitlistPosition} on waitlist</span>}
                  {r.attendance && <StatusBadge status="COMPLETED" />}
                </div>
                {r.status === "CONFIRMED" && <p className="mt-2 font-mono text-xs text-ink-500">{r.ticketCode}</p>}
                {tab === "upcoming" && (
                  <ActionButton action={cancelEventAction} fields={{ id: r.eventId, path: "/dashboard/events" }} variant="ghost" className="mt-2" confirm="Cancel your registration?" confirmLabel="Cancel registration">
                    Cancel registration
                  </ActionButton>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title={tab === "past" ? "No past events" : "No upcoming registrations"} body="Browse meetups, workshops and pitch competitions near you." action={<ButtonLink href="/events">Browse events</ButtonLink>} />
      )}
    </>
  );
}
