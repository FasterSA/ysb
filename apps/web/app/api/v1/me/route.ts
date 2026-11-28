import { members } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async ({ actor }) => ({ id: actor!.id, email: actor!.email, name: actor!.name, roles: actor!.roles.map((r) => r.key), profile: await members.myProfile(actor!) }), { auth: true });
