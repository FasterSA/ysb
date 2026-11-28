import { members } from "@ysb/core";
import { api, body } from "@/lib/api";
export const POST = api(async ({ req, actor, ip }) => {
  const r = await members.submitInquiry(await body(req), { ip, userId: actor?.id });
  return { id: r.id, received: true };
}, { limit: 20 });
