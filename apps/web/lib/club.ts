import "server-only";
import { campus, type Actor } from "@ysb/core";
export async function clubCtx(actor: Actor) {
  return campus.clubForDashboard(actor);
}
