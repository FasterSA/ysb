import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth, env, type Actor, type PermissionKey } from "@ysb/core";

/** Admin sessions are separate from website sessions (own cookie on the admin host, shorter lifetime). */
export const ADMIN_COOKIE = "ysb_admin_session";

export const getAdminSession = cache(async () => auth.getSession((await cookies()).get(ADMIN_COOKIE)?.value, "ADMIN"));

/** Every admin page calls this. Permission checks are repeated in the core services. */
export async function requireAdmin(perm?: PermissionKey): Promise<Actor> {
  const s = await getAdminSession();
  if (!s || !s.actor.permissions.has("admin.access")) redirect("/login");
  if (!s.mfaVerified) redirect("/2fa");
  if (perm && !s.actor.permissions.has(perm)) redirect("/?denied=" + perm);
  return s.actor;
}

export async function setAdminCookie(token: string, expires: Date) {
  (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, secure: env.isProd, sameSite: "strict", path: "/", expires });
}
export async function clearAdminCookie() {
  (await cookies()).delete(ADMIN_COOKIE);
}
export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
}
