"use server";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { AppError, auth } from "@ysb/core";
import { formObj, type ActionState } from "@/lib/action";
import { ADMIN_COOKIE, clearAdminCookie, clientIp, getAdminSession, setAdminCookie } from "@/lib/session";

export async function adminLogin(_: ActionState, fd: FormData): Promise<ActionState> {
  const input = formObj(fd);
  let next = "/";
  try {
    const r = await auth.login(input, { app: "ADMIN", ip: await clientIp(), userAgent: (await headers()).get("user-agent") ?? undefined });
    await setAdminCookie(r.token, r.expiresAt);
    if (r.needsMfa || r.mfaSetupRequired) next = "/2fa";
  } catch (e) {
    if (e instanceof AppError) return { ok: false, message: e.message, values: { email: input.email } };
    throw e;
  }
  redirect(next);
}

export async function adminLogout() {
  await auth.logout((await cookies()).get(ADMIN_COOKIE)?.value);
  await clearAdminCookie();
  redirect("/login");
}

export async function verify2fa(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await getAdminSession();
  if (!s) redirect("/login");
  try {
    if (fd.get("mode") === "setup") await auth.confirmTotpSetup(s.actor.id, s.sessionId, String(fd.get("code") ?? ""));
    else await auth.verifyMfa(s.actor.id, s.sessionId, String(fd.get("code") ?? ""), await clientIp());
  } catch (e) {
    if (e instanceof AppError) return { ok: false, message: e.message, fields: e.fields };
    throw e;
  }
  redirect("/");
}
