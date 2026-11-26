import Link from "next/link";
import { events, EVENT_TYPE_LABEL } from "@ysb/core";
import { ButtonLink, Card, PageTitle, StatusBadge, Table, Td, fmtDateTime } from "@ysb/ui";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Events" };
export default async function Events() {
  const actor = await requireAdmin("events.manage");
  const list = await events.adminListEvents(actor);
  return (
    <>
      <PageTitle title="Events" description="Create events, manage registrations, capacity, waitlists, attendance and certificates." actions={<ButtonLink href="/events/new" size="sm">New event</ButtonLink>} />
      <Card>
        <Table head={["Event", "Type", "When", "Registered", "Status"]} minWidth={820}>
          {list.map((e) => (
            <tr key={e.id}>
              <Td><Link href={`/events/${e.id}`} className="font-medium hover:text-brand-800">{e.title}</Link><p className="text-xs text-ink-500">{e.venue}{e.district ? `, ${e.district.name}` : ""}</p></Td>
              <Td className="text-ink-500">{EVENT_TYPE_LABEL[e.type]}</Td>
              <Td className="whitespace-nowrap text-ink-500">{fmtDateTime(e.startsAt)}</Td>
              <Td className="tabular-nums">{e._count.registrations} / {e.capacity}</Td>
              <Td><StatusBadge status={e.status} /></Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
