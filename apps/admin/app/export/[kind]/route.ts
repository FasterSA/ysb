import { NextResponse, type NextRequest } from "next/server";
import { analytics, members, settings, AppError, audit, type ReportType } from "@ysb/core";
import { getAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** CSV exports and printable (PDF) reports. All exports are permission-checked and audit-logged. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const s = await getAdminSession();
  if (!s?.mfaVerified) return new NextResponse("Unauthorized", { status: 401 });
  const kind = (await params).kind;
  const type = req.nextUrl.searchParams.get("type") as ReportType | null;
  try {
    let body = "";
    let name = `ysb-${kind}.csv`;
    if (kind === "members") body = await members.exportMembersCsv(s.actor);
    else if (kind === "audit") body = await members.exportAuditCsv(s.actor);
    else if (kind === "report" && type && type in analytics.REPORT_TYPES) {
      body = await analytics.reportCsv(s.actor, type);
      name = `ysb-${type}-report.csv`;
    } else if (kind === "report-print" && type && type in analytics.REPORT_TYPES) {
      if (!s.actor.permissions.has("reports.export")) throw new AppError("Not allowed", 403);
      const r = await analytics.buildReport(s.actor, type);
      const org = await settings.getSetting("organisation");
      await audit({ actor: s.actor, action: "export.report", summary: `Exported ${r.title} (${r.period}) as PDF` });
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
      body{font-family:Inter,system-ui,sans-serif;color:#101828;margin:32px;font-size:12px}h1{font-size:20px;margin:0}p.m{color:#64748b}
      table{border-collapse:collapse;width:100%;margin-top:16px}th,td{border-bottom:1px solid #e2e8f0;text-align:left;padding:6px 8px}th{color:#64748b;font-weight:500}
      .k{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}.k div{border:1px solid #e2e8f0;border-radius:8px;padding:8px}.k b{display:block;font-size:16px}
      @media print{button{display:none}}</style></head><body>
      <p class="m">${esc(org.name)}</p><h1>${esc(r.title)}</h1><p class="m">${esc(r.period)} · generated ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</p>
      <div class="k">${r.summary.map(([k, v]) => `<div>${esc(k)}<b>${esc(v)}</b></div>`).join("")}</div>
      <table><thead><tr>${r.header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${r.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <button onclick="print()" style="margin-top:16px">Print / Save as PDF</button><script>window.onload=()=>print()</script></body></html>`;
      return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    } else return new NextResponse("Unknown export", { status: 404 });
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    return new NextResponse(e instanceof AppError ? e.message : "Export failed", { status: e instanceof AppError ? e.status : 500 });
  }
}
