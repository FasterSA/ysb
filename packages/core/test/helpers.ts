import { prisma } from "@ysb/db";
import { auth, loadActor, type Actor } from "../src";

let n = 0;
export async function makeUser(opts: { roles?: string[]; dob?: string; role?: "founder" | "student" | "mentor" | "investor"; guardianEmail?: string; district?: string } = {}) {
  n++;
  const email = `u${Date.now()}${n}@test.local`;
  const r = await auth.register(
    { fullName: `Test User ${n}`, email, password: "Password!123", dateOfBirth: opts.dob ?? "2000-01-01", primaryRole: opts.role ?? "founder", acceptTerms: "on", guardianEmail: opts.guardianEmail, districtId: opts.district ?? "dhaka" },
    { ip: `10.0.${n}.1` },
  );
  await prisma.user.update({ where: { id: r.userId }, data: { status: "ACTIVE", emailVerifiedAt: new Date() } });
  for (const key of opts.roles ?? []) {
    const role = await prisma.role.findUniqueOrThrow({ where: { key } });
    await prisma.userRole.create({ data: { userId: r.userId, roleId: role.id } });
  }
  return (await loadActor(r.userId)) as Actor;
}
export const reload = async (a: Actor) => (await loadActor(a.id)) as Actor;
export async function category() {
  return (await prisma.businessCategory.findFirstOrThrow()).id;
}
