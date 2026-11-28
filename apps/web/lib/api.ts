import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, auth, env, rateLimit, type Actor } from "@ysb/core";
import { SESSION_COOKIE } from "./session";

type Ctx = { req: NextRequest; actor: Actor | null; params: Record<string, string>; ip: string };

/**
 * REST handler wrapper: JSON errors, per-IP rate limit, session auth (cookie or Bearer),
 * and a same-origin check on cookie-authenticated writes (CSRF protection).
 */
export function api(fn: (c: Ctx) => Promise<unknown>, opts: { auth?: boolean; limit?: number } = {}) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
    try {
      await rateLimit(`api:${ip}`, opts.limit ?? 300, 60);
      const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
      const cookie = req.cookies.get(SESSION_COOKIE)?.value;
      const session = await auth.getSession(bearer || cookie, "WEB");
      if (cookie && !bearer && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        const origin = req.headers.get("origin");
        if (!origin || new URL(origin).host !== new URL(env.appUrl).host) throw new AppError("Cross-site request blocked", 403, "csrf");
      }
      if (opts.auth && !session) throw new AppError("Authentication required", 401, "unauthorized");
      const data = await fn({ req, actor: session?.actor ?? null, params: await ctx.params, ip });
      if (data instanceof Response) return data;
      return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: { code: "server_error", message: "Internal error" } }, { status: 500 });
    }
  };
}

export async function body(req: NextRequest): Promise<Record<string, unknown>> {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) return (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fd = await req.formData();
  return Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));
}

export const sp = (req: NextRequest) => Object.fromEntries(req.nextUrl.searchParams.entries());
