import { NextResponse } from "next/server";
import { readLocal, storageMode } from "@ysb/core";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

/** Serves PUBLIC uploads in local-storage mode. Private files are never served from here. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (storageMode() !== "local") return new NextResponse("Not found", { status: 404 });
  const key = (await params).key.join("/");
  if (!/^[a-z0-9/_-]+\.(jpg|png|webp|pdf)$/i.test(key)) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await readLocal("public", key);
    return new NextResponse(new Uint8Array(data), { headers: { "Content-Type": TYPES[key.split(".").pop()!.toLowerCase()], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
