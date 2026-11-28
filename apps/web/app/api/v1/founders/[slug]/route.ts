import { directory, NotFoundError } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ params, actor }) => {
  const r = await directory.getPublicProfile(actor, params.slug);
  if (!r) throw new NotFoundError("Profile");
  return r;
});
