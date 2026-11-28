import { events, NotFoundError } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ params, actor }) => {
  const r = await events.getEvent(params.slug, actor);
  if (!r) throw new NotFoundError("Event");
  return r;
});
