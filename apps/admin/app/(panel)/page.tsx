import Link from "next/link";
import { analytics, automation } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, Stat, Table, Td, fmtDateTime, fmtNum } from "@ysb/ui";
import { GrowthChart } from "@/components/charts";
import { DashboardCustomizer } from "@/components/dashboard-customizer";
import { requireAdmin } from "@/lib/session";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const actor = await requireAdmin();
  const sp = await searchParams;
  if (!actor.permissions.has("dashboard.view")) return <Alert>Your role has no dashboard access. Use the menu to open your modules.</Alert>;
  const [o, growth, divisions, layout] = await Promise.all([
    analytics.adminOverview(actor),
    analytics.growthSeries(12),
    analytics.divisionStats(),
    automation.getDashboardLayout(actor),
  ]);
  const allowedCatalog = automation.AVAILABLE_WIDGETS.filter((w) => actor.permissions.has(w.perm));
  const isVisible = (type: string) => layout.some((w) => w.type === type && w.visible);

  return (
    <>
      {sp.denied && <Alert tone="warning" className="mb-4">You don&apos;t have permission for that module ({sp.denied}).</Alert>}
      <PageTitle
        title="Platform overview"
        description="Live figures from the database across all 8 divisions. Customize which widgets appear below."
        actions={<DashboardCustomizer initial={layout} catalog={allowedCatalog} />}
      />

      {isVisible("kpis") && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <Stat label="Registered members" value={fmtNum(o.members)} href="/members" />
          <Stat label="Founders" value={fmtNum(o.founders)} />
          <Stat label="Startups" value={fmtNum(o.startups)} href="/startups" />
          <Stat label="Verified businesses" value={fmtNum(o.verified)} />
          <Stat label="Pending verification" value={o.pendingVerification} href="/verification" />
          <Stat label="Institutions" value={o.institutions} href="/campus" />
          <Stat label="Active campus clubs" value={o.clubs} />
          <Stat label="Pending club applications" value={o.pendingCampus} href="/campus" />
          <Stat label="Mentors" value={o.mentors} href="/mentors" />
          <Stat label="Investors" value={o.investors} />
          <Stat label="Published events" value={o.events} href="/events" />
          <Stat label="Event registrations" value={fmtNum(o.registrations)} />
          <Stat label="Award nominations" value={o.nominations} href="/awards" />
          <Stat label="Open reports" value={o.pendingReports} href="/moderation" />
          <Stat label="New inquiries" value={o.newInquiries} href="/inquiries" />
        </div>
      )}

      {isVisible("pending_queues") && (
        <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader title="Growth" description="New members and startups per month (last 12 months)" />
            <div className="p-4">
              <GrowthChart data={growth} />
            </div>
          </Card>
          <Card>
            <CardHeader title="By division" action={<Link href="/analytics" className="text-sm text-brand-700">District detail</Link>} />
            <Table head={["Division", "Members", "Startups", "Clubs"]} minWidth={360}>
              {divisions.map((d) => (
                <tr key={d.id}>
                  <Td>{d.name}</Td>
                  <Td className="tabular-nums">{d.members}</Td>
                  <Td className="tabular-nums">{d.businesses}</Td>
                  <Td className="tabular-nums">{d.clubs}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
      )}

      {isVisible("recent_activity") && o.recent.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Recent activity" action={<Link href="/audit" className="text-sm text-brand-700">Audit log</Link>} />
          <ul className="divide-y divide-ink-100">
            {o.recent.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5 text-sm">
                <span>{r.summary}</span>
                <span className="text-xs text-ink-500">
                  {r.actorEmail ?? "system"} · {fmtDateTime(r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
