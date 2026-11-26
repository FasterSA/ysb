import { analytics } from "@ysb/core";
import { Card, CardHeader, PageTitle, Stat, Table, Td } from "@ysb/ui";
import { GrowthChart, HBar } from "@/components/charts";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Analytics" };
export default async function Analytics() {
  const actor = await requireAdmin("reports.view");
  const [a, districts] = await Promise.all([analytics.analytics(actor), analytics.districtStats()]);
  return (
    <>
      <PageTitle title="Analytics" description="Participation across the ecosystem." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Districts reached" value={`${districts.filter((d) => d.members > 0).length} / 64`} />
        <Stat label="Event attendance rate" value={a.attendanceRate === null ? "—" : `${a.attendanceRate}%`} hint="Check-ins ÷ confirmed (past events)" />
        <Stat label="Members (12 mo.)" value={a.growth.reduce((s, g) => s + g.users, 0)} />
        <Stat label="Startups (12 mo.)" value={a.growth.reduce((s, g) => s + g.businesses, 0)} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card><CardHeader title="Registrations by month" /><div className="p-4"><GrowthChart data={a.growth} /></div></Card>
        <Card><CardHeader title="Businesses by category" /><div className="p-4"><HBar data={a.byCategory} label="Businesses" /></div></Card>
        <Card><CardHeader title="Members by role" /><div className="p-4"><HBar data={a.byRole} label="Members" /></div></Card>
        <Card>
          <CardHeader title="Top districts by members" />
          <Table head={["District", "Division", "Members", "Startups", "Clubs", "Registrations"]} minWidth={520}>
            {districts.slice(0, 15).map((d) => (
              <tr key={d.id}><Td>{d.name}</Td><Td className="text-ink-500">{d.division}</Td><Td className="tabular-nums">{d.members}</Td><Td className="tabular-nums">{d.businesses}</Td><Td className="tabular-nums">{d.clubs}</Td><Td className="tabular-nums">{d.registrations}</Td></tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
