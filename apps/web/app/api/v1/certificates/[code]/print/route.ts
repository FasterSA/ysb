import { NextResponse } from "next/server";
import { events, settings, NotFoundError, env } from "@ysb/core";
import { api } from "@/lib/api";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Printable certificate (browser "Save as PDF"). */
export const GET = api(async ({ params }) => {
  const c = await events.verifyCertificate(params.code);
  if (!c || c.revokedAt) throw new NotFoundError("Certificate");
  const org = await settings.getSetting("organisation");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(c.title)}</title><style>
  @page{size:A4 landscape;margin:0}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#101828}
  .c{box-sizing:border-box;width:297mm;height:210mm;padding:22mm;border:10px solid #15803d;display:flex;flex-direction:column;justify-content:space-between}
  h1{font-size:34px;margin:0;letter-spacing:-.5px}.n{font-size:30px;font-weight:600;margin:18px 0 6px}.m{color:#64748b;font-size:14px}
  </style></head><body><div class="c"><div><p class="m">${esc(org.name)}</p><h1>Certificate</h1></div>
  <div><p class="m">This certifies that</p><p class="n">${esc(c.user.profile?.fullName ?? "")}</p><p style="font-size:18px">${esc(c.title)}</p></div>
  <div class="m">Issued ${c.issuedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · Verify at ${esc(env.appUrl)}/certificates/${esc(c.code)} · ${esc(c.code)}</div></div>
  <script>window.onload=()=>window.print()</script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
});
