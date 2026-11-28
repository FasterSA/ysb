import { notFound } from "next/navigation";
import { prisma } from "@ysb/db";
import { events, env } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, Stat, StatusBadge, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, Submit } from "@/components/form";
import { EventForm } from "@/components/event-form";
import { checkIn, deleteEvent, eventReminders, eventStatus } from "@/app/actions/admin";
import { districtOpts, eventTypes } from "@/lib/refs";
import { requireAdmin } from "@/lib/session";

export default async function EventAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const actor = await requireAdmin("events.manage");
  const { id } = await params;
  const e = await prisma.event.findUnique({ where: { id } });
  if (!e || e.deletedAt) notFound();
  const regs = await events.eventRegistrations(actor, id);
  const confirmed = regs.filter((r) => r.status === "CONFIRMED");
  return (
    <>
      <PageTitle title={e.title} description={<><StatusBadge status={e.status} /> · {fmtDateTime(e.startsAt)} · <a className="text-brand-700" target="_blank" href={`${env.appUrl}/events/${e.slug}`}>public page ↗</a></>} actions={
        <>
          {e.status !== "PUBLISHED" ? <ActionButton action={eventStatus} fields={{ id, status: "PUBLISHED" }} variant="primary" size="md">Publish</ActionButton> : <ActionButton action={eventStatus} fields={{ id, status: "DRAFT" }} size="md" confirm="Unpublish this event? It disappears from the public calendar.">Unpublish</ActionButton>}
          <ActionButton action={eventReminders} fields={{ id }} size="md" confirm={`Send a reminder to ${confirmed.length} confirmed registrants?`} confirmLabel="Send">Send reminders</ActionButton>
          <ActionButton action={deleteEvent} fields={{ id }} variant="danger" size="md" confirm="Delete this event?" confirmLabel="Delete">Delete</ActionButton>
        </>
      } />
      {(await searchParams).created && <Alert tone="success" className="mb-4">Draft event created. Review and publish it.</Alert>}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Confirmed" value={`${confirmed.length} / ${e.capacity}`} />
        <Stat label="Waitlisted" value={regs.filter((r) => r.status === "WAITLISTED").length} />
        <Stat label="Checked in" value={regs.filter((r) => r.attendance).length} />
        <Stat label="Cancelled" value={regs.filter((r) => r.status === "CANCELLED").length} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Registrations & attendance" action={
            <ActionForm action={checkIn} className="flex items-end gap-2">
              <input type="hidden" name="eventId" value={id} />
              <FInput name="ticket" label="Scan / enter ticket code" placeholder="YSB-XXXXXXXXXX" className="w-48" />
              <Submit size="sm">Check in</Submit>
            </ActionForm>
          } />
          <Table head={["Member", "Ticket", "Status", "Attendance"]} minWidth={560}>
            {regs.map((r) => (
              <tr key={r.id}>
                <Td>{r.user.profile?.fullName}{r.user.profile?.isMinor && <span className="ml-1 text-xs text-amber-700">u18{r.user.profile.guardianConsentAt ? " · consent ✓" : " · no consent"}</span>}<p className="text-xs text-ink-500">{r.user.profile?.district?.name}{r.teamName ? ` · ${r.teamName}` : ""}</p></Td>
                <Td className="font-mono text-xs">{r.ticketCode}</Td>
                <Td><StatusBadge status={r.status} />{r.waitlistPosition ? ` #${r.waitlistPosition}` : ""}</Td>
                <Td>{r.attendance ? fmtDateTime(r.attendance.checkedInAt) : r.status === "CONFIRMED" ? <ActionButton action={checkIn} fields={{ eventId: id, ticket: r.id }}>Mark attended</ActionButton> : "—"}</Td>
              </tr>
            ))}
          </Table>
          {!regs.length && <p className="p-5 text-sm text-ink-500">No registrations yet.</p>}
        </Card>
        <Card className="p-5"><EventForm e={e} types={eventTypes} districts={await districtOpts()} /></Card>
      </div>
    </>
  );
}
