"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { cms, members, network } from "@ysb/core";
import { getActor, clientIp } from "@/lib/session";
import { run, type ActionState } from "@/lib/action";

export async function setLang(fd: FormData) {
  const lang = String(fd.get("lang") ?? "en").replace(/[^a-z0-9-]/gi, "").slice(0, 10) || "en";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function subscribeNewsletter(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(fd, (i) => cms.subscribeNewsletter(String(i.email ?? ""), i.name ? String(i.name) : undefined, String(i.source ?? "footer")), {
    success: "You're subscribed! Watch your inbox for YSB updates.",
  });
}

export async function submitContact(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await getActor();
  const ip = await clientIp();
  return run(fd, (i) => members.submitInquiry(i, { ip, userId: actor?.id }), {
    success: "Thank you — your message has been received. We'll reply to the email address you gave.",
  });
}

export async function submitReport(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await getActor();
  return run(fd, (i) => network.fileReport(actor, i), { success: "Report submitted. Moderators review reports within 48 hours; safeguarding concerns are escalated immediately." });
}
