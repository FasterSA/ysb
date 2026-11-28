import Link from "next/link";
import { campus } from "@ysb/core";
import { Badge, Card, EmptyState, PageTitle, StatusBadge, Table, Td } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function RegionCampuses() {
  const actor = await requireActor();
  if (!actor.permissions.has("campus.view")) return <EmptyState title="Not available" />;
  const list = await campus.regionalCampuses(actor);
  return (
    <>
      <PageTitle title="Campuses in your region" description="Institutions, clubs and their latest activity reports. Club applications are decided in the Admin Panel by campus staff." />
      <Card>
        <Table head={["Institution", "District", "Club", "Members", "Markets", "Latest report"]} minWidth={820}>
          {list.map((i) => {
            const c = i.clubs[0];
            return (
              <tr key={i.id}>
                <Td>
                  <Link href={`/campus/${i.slug}`} className="font-medium hover:text-brand-800">{i.name}</Link>
                </Td>
                <Td className="text-ink-500">{i.district.name}</Td>
                <Td>{c ? <StatusBadge status={c.status} /> : i.applications.length ? <Badge tone="amber">Application pending</Badge> : <Badge>None</Badge>}</Td>
                <Td className="tabular-nums">{c?._count.members ?? "—"}</Td>
                <Td className="tabular-nums">{c?._count.markets ?? "—"}</Td>
                <Td>{c?.reports[0] ? <>{c.reports[0].month} <StatusBadge status={c.reports[0].status} /></> : "—"}</Td>
              </tr>
            );
          })}
        </Table>
        {!list.length && <p className="p-5 text-sm text-ink-500">No institutions in your region yet.</p>}
      </Card>
    </>
  );
}
