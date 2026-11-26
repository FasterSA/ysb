import { prisma } from "@ysb/db";
import { events, NotFoundError } from "@ysb/core";
import { api, body } from "@/lib/api";
async function eventId(slug: string) {
  const e = await prisma.event.findUnique({ where: { slug }, select: { id: true } });
  if (!e) throw new NotFoundError("Event");
  return e.id;
}
export const POST = api(async ({ req, actor, params }) => events.registerForEvent(actor, await eventId(params.slug), String((await body(req)).teamName ?? "")), { auth: true, limit: 30 });
export const DELETE = api(async ({ actor, params }) => {
  await events.cancelRegistration(actor, await eventId(params.slug));
  return { cancelled: true };
}, { auth: true });
