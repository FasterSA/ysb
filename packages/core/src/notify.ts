import { prisma } from "@ysb/db";
import { sendEmail } from "./email";
import { env } from "./env";

type Kind = "application_status" | "mentorship" | "award" | "event_reminder" | "connection" | "announcement" | "opportunity" | "safety";

const prefKey: Record<Kind, keyof Omit<NonNullable<Awaited<ReturnType<typeof prisma.notificationPreference.findUnique>>>, "userId" | "email"> | null> = {
  application_status: null, // always delivered in-app
  safety: null,
  mentorship: "mentorship",
  award: "awards",
  event_reminder: "events",
  connection: "connections",
  announcement: "announcements",
  opportunity: "opportunities",
};

/** Creates an in-app notification and, if the member opted in and SMTP is configured, emails it. */
export async function notify(userId: string, kind: Kind, title: string, body: string, href?: string) {
  const pref = await prisma.notificationPreference.findUnique({ where: { userId } });
  const k = prefKey[kind];
  if (pref && k && pref[k] === false) return null;
  const n = await prisma.notification.create({ data: { userId, type: kind, title, body, href } });
  if (pref?.email) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user) {
      const link = href ? `\n\n${href.startsWith("http") ? href : env.appUrl + href}` : "";
      const r = await sendEmail(user.email, title, `${body}${link}`);
      if (r.sent) await prisma.notification.update({ where: { id: n.id }, data: { emailedAt: new Date() } });
    }
  }
  return n;
}
