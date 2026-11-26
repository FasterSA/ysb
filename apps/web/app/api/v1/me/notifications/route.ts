import { members } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ actor }) => members.myNotifications(actor!, 100), { auth: true });
export const POST = api(async ({ actor }) => {
  await members.markNotificationsRead(actor);
  return { ok: true };
}, { auth: true });
