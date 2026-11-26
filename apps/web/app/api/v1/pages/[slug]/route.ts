import { content, NotFoundError } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ params }) => {
  const p = await content.getPublishedPage(params.slug);
  if (!p) throw new NotFoundError("Page");
  return p;
});
