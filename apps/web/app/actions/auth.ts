"use server";
import { redirect } from "next/navigation";
import { AppError, auth } from "@ysb/core";
import { act, formObj, run, type ActionState } from "@/lib/action";
import { clearSessionCookie, clientIp, getActor, setSessionCookie, userAgent } from "@/lib/session";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";

const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const input = formObj(fd);
  try {
    const r = await auth.login(input, { app: "WEB", ip: await clientIp(), userAgent: await userAgent() });
    await setSessionCookie(r.token, r.expiresAt);
  } catch (e) {
    if (e instanceof AppError) return { ok: false, message: e.message, fields: e.fields, values: { email: input.email } };
    throw e;
  }
  redirect(safeNext(input.next));
}

export async function registerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let result: Awaited<ReturnType<typeof auth.register>> | null = null;
  const ip = await clientIp();
  const r = await run(fd, async (i) => {
    result = await auth.register(i, { ip });
    const s = await auth.login({ email: i.email, password: i.password }, { app: "WEB", ip, userAgent: await userAgent() });
    await setSessionCookie(s.token, s.expiresAt);
  });
  if (!r?.ok) return r;
  redirect(`/onboarding?email=${result!.emailSent ? "sent" : "pending"}${result!.isMinor ? "&minor=1" : ""}`);
}

export async function logoutAction() {
  await auth.logout((await cookies()).get(SESSION_COOKIE)?.value);
  await clearSessionCookie();
  redirect("/");
}

export async function forgotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  let configured = true;
  const r = await act(async () => {
    configured = (await auth.requestPasswordReset(String(fd.get("email") ?? ""), ip)).emailConfigured;
  });
  if (!r?.ok) return r;
  return { ok: true, message: configured ? "If an account exists for that email, a reset link is on its way. It expires in 1 hour." : "Password reset emails can't be sent because the email provider isn't configured yet. Contact member support." };
}

export async function resetAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(fd, (i) => auth.resetPassword(i), { redirectTo: "/login?reset=1" });
}

export async function resendVerificationAction(): Promise<ActionState> {
  const a = await getActor();
  if (!a) return { ok: false, message: "Log in first" };
  const r = await auth.issueEmailVerification(a.id, a.email);
  return r.sent ? { ok: true, message: "Verification email sent." } : { ok: false, message: "We couldn't send email: the email provider isn't configured yet." };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await getActor();
  if (!a) return { ok: false, message: "Log in first" };
  return act(() => auth.changePassword(a.id, String(fd.get("currentPassword") ?? ""), String(fd.get("newPassword") ?? "")), { success: "Password changed" });
}

export async function guardianConsentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return act(() => auth.giveGuardianConsent(String(fd.get("token") ?? "")), { success: "Thank you. Consent has been recorded. You can withdraw it at any time by contacting our safeguarding lead." });
}
