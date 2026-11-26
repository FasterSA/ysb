/**
 * Operational CLI.
 *   npx tsx packages/db/scripts/admin-tools.ts reset-2fa <email>       # lost authenticator
 *   npx tsx packages/db/scripts/admin-tools.ts grant <email> <roleKey> # e.g. super_admin
 *   npx tsx packages/db/scripts/admin-tools.ts purge-documents         # retention: delete expired verification files
 */
import "dotenv/config";
import { prisma } from "../src";
import { audit, deleteFile } from "../../core/src";

const [cmd, a, b] = process.argv.slice(2);
async function main() {
  if (cmd === "reset-2fa") {
    const u = await prisma.user.update({ where: { email: a.toLowerCase() }, data: { totpSecret: null, totpEnabledAt: null } });
    await prisma.session.deleteMany({ where: { userId: u.id, app: "ADMIN" } });
    await audit({ action: "auth.2fa_reset_cli", summary: `2FA reset from server CLI for ${u.email}`, targetType: "user", targetId: u.id });
    console.log("2FA reset. The user will set it up again at next admin sign-in.");
  } else if (cmd === "grant") {
    const u = await prisma.user.findUniqueOrThrow({ where: { email: a.toLowerCase() } });
    const r = await prisma.role.findUniqueOrThrow({ where: { key: b } });
    if (!(await prisma.userRole.findFirst({ where: { userId: u.id, roleId: r.id, clubId: null, districtId: null, divisionId: null } }))) await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } });
    await audit({ action: "roles.assign_cli", summary: `Granted ${b} to ${u.email} from server CLI`, targetType: "user", targetId: u.id });
    console.log(`Granted ${b} to ${u.email}`);
  } else if (cmd === "purge-documents") {
    const docs = await prisma.verificationDocument.findMany({ where: { deletedAt: null, purgeAfter: { lt: new Date() } } });
    for (const d of docs) {
      await deleteFile("private", d.storageKey);
      await prisma.verificationDocument.update({ where: { id: d.id }, data: { deletedAt: new Date() } });
    }
    await audit({ action: "privacy.retention_purge", summary: `Deleted ${docs.length} verification documents past retention` });
    console.log(`Purged ${docs.length} documents`);
  } else console.log("Commands: reset-2fa <email> | grant <email> <roleKey> | purge-documents");
}
main().finally(() => prisma.$disconnect());
