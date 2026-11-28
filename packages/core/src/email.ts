import nodemailer from "nodemailer";
import { env } from "./env";

export function emailConfigured() {
  return !!(env.smtp.host && env.smtp.user && env.smtp.pass);
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  if (!emailConfigured()) return null;
  transport ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
  return transport;
}

export type EmailResult = { sent: boolean; reason?: string };

/**
 * Sends an email when SMTP is configured. When it isn't, nothing is sent and the caller
 * gets `{ sent: false }` so the UI can say so honestly (no fake "email sent" messages).
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<EmailResult> {
  const t = getTransport();
  if (!t) {
    if (!env.isProd) console.info(`[email:not-configured] to=${to} subject="${subject}"\n${text}`);
    return { sent: false, reason: "Email provider is not configured" };
  }
  try {
    await t.sendMail({ from: env.smtp.from, to, subject, text });
    return { sent: true };
  } catch (e) {
    console.error("[email] send failed", e);
    return { sent: false, reason: "Email delivery failed" };
  }
}
