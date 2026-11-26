import { NextResponse } from "next/server";
import { prisma } from "@ysb/db";
import { emailConfigured, storageMode } from "@ysb/core";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", db: "ok", email: emailConfigured() ? "configured" : "not_configured", storage: storageMode(), time: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "error", db: "down" }, { status: 503 });
  }
}
