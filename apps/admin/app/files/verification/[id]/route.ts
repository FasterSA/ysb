import { NextResponse } from "next/server";
import { business, privateSignedUrl, readLocal, storageMode, AppError } from "@ysb/core";
import { getAdminSession } from "@/lib/session";

/** Streams a private verification document to an authorised reviewer. Every view is audit-logged. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getAdminSession();
  if (!s?.mfaVerified) return new NextResponse("Unauthorized", { status: 401 });
  try {
    const d = await business.getVerificationDocument(s.actor, (await params).id);
    if (storageMode() === "s3") return NextResponse.redirect((await privateSignedUrl(d.storageKey, 120))!);
    const data = await readLocal("private", d.storageKey);
    return new NextResponse(new Uint8Array(data), { headers: { "Content-Type": d.mimeType, "Content-Disposition": `inline; filename="${d.fileName.replace(/"/g, "")}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    return new NextResponse(e instanceof AppError ? e.message : "Not found", { status: e instanceof AppError ? e.status : 404 });
  }
}
