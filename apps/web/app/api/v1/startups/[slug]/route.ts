import { directory, NotFoundError } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ params, actor }) => {
  const r = await directory.getPublicBusiness(params.slug, actor);
  if (!r) throw new NotFoundError("Business");
  return r.business;
});
