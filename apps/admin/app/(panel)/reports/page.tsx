import { analytics } from "@ysb/core";
import { Card, PageTitle } from "@ysb/ui";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Reports" };
export default async function Reports() {
  const actor = await requireAdmin("reports.view");
  const canExport = actor.permissions.has("reports.export");
  return (
    <>
      <PageTitle title="Reports" description="Organisational reports from live, audited data for nonprofit reporting and partners. Exports are audit-logged." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(analytics.REPORT_TYPES).map(([k, label]) => (
          <Card key={k} className="flex items-center justify-between gap-3 p-4">
            <span className="font-medium">{label}</span>
            {canExport ? (
              <span className="flex gap-2 text-sm">
                <a href={`/export/report?type=${k}`} className="rounded-md border border-ink-300 px-2.5 py-1 hover:bg-ink-50">CSV</a>
                <a href={`/export/report-print?type=${k}`} target="_blank" className="rounded-md border border-ink-300 px-2.5 py-1 hover:bg-ink-50">PDF</a>
              </span>
            ) : <span className="text-xs text-ink-500">Export permission required</span>}
          </Card>
        ))}
      </div>
    </>
  );
}
