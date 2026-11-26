import { NextResponse } from "next/server";
import { members } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ actor }) => {
  const data = await members.exportMyData(actor!);
  return new NextResponse(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="ysb-my-data.json"`, "Cache-Control": "no-store" } });
}, { auth: true, limit: 5 });
