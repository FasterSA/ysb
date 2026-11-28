import { awards } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async () => {
  const p = await awards.currentProgramme();
  return p ? { ...p, nominationsOpen: awards.nominationsOpen(p), results: p.resultsPublishedAt ? await awards.publishedResults(p.id) : null } : null;
});
