import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth, env, type Actor } from "@ysb/core";

export const SESSION_COOKIE = "ysb_session";

/** Current session (memoised per request). Cookie is HttpOnly, Secure in production, host-only. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return auth.getSession(token, "WEB");
});

export async function getActor(): Promise<Actor | null> {
  return (await getSession())?.actor ?? null;
}

export async function requireActor(next?: string): Promise<Actor> {
  const a = await getActor();
  if (!a) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return a;
}

export async function setSessionCookie(token: string, expires: Date) {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", expires });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}
export async function userAgent() {
  return (await headers()).get("user-agent") ?? undefined;
}
