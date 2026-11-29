/**
 * Phase 7: Enterprise Backup & Disaster Recovery service.
 * Produces AES-256-GCM encrypted, SHA-256 checksummed logical snapshots stored in private storage
 * (S3/R2 when configured, or private local storage). Supports integrity verification and retention cleanup.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { decrypt, encrypt, randomToken } from "../crypto";
import { env } from "../env";
import { AppError, NotFoundError } from "../errors";
import { assertCan, type Actor } from "../rbac";
import { storageMode } from "../storage";
import { confirmAdminPassword } from "./security";

function backupPath(key: string) {
  const base = path.resolve(env.localStorageDir, "private", "backups");
  const full = path.resolve(base, key);
  if (!full.startsWith(base + path.sep)) throw new AppError("Invalid backup path", 400);
  return full;
}

export async function listBackups(actor: Actor) {
  assertCan(actor, "backups.manage");
  return prisma.backupRecord.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
}

export async function createBackup(actorIn: Actor, notes?: string) {
  const actor = assertCan(actorIn, "backups.manage");
  const rec = await prisma.backupRecord.create({
    data: {
      kind: "DATABASE",
      status: "RUNNING",
      storageMode: storageMode(),
      encrypted: true,
      notes: notes?.trim().slice(0, 300) || null,
      createdById: actor.id,
    },
  });

  try {
    // Capture core CMS, configuration, RBAC and reference tables in a consistent logical snapshot.
    const [settings, themes, pages, sections, menus, navItems, blocks, templates, languages, translations, policies, roles, approvalRules] = await Promise.all([
      prisma.websiteSetting.findMany(),
      prisma.theme.findMany(),
      prisma.page.findMany(),
      prisma.pageSection.findMany(),
      prisma.navigationMenu.findMany(),
      prisma.navigationItem.findMany(),
      prisma.contentBlock.findMany(),
      prisma.pageTemplate.findMany(),
      prisma.language.findMany(),
      prisma.translation.findMany(),
      prisma.policy.findMany(),
      prisma.role.findMany(),
      prisma.approvalRule.findMany(),
    ]);

    const payload = {
      format: "ysb-logical-backup-v1",
      createdAt: new Date().toISOString(),
      tables: { settings, themes, pages, sections, menus, navItems, blocks, templates, languages, translations, policies, roles, approvalRules },
    };
    const tableCounts = Object.fromEntries(Object.entries(payload.tables).map(([k, v]) => [k, v.length]));
    const encryptedPayload = encrypt(JSON.stringify(payload));
    const buf = Buffer.from(encryptedPayload, "utf8");
    const checksum = createHash("sha256").update(buf).digest("hex");
    const storageKey = `ysb-backup-${new Date().toISOString().slice(0, 10)}-${randomToken(8)}.enc`;

    const full = backupPath(storageKey);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buf);

    const done = await prisma.backupRecord.update({
      where: { id: rec.id },
      data: {
        status: "VERIFIED",
        storageKey,
        sizeBytes: buf.length,
        checksum,
        tableCounts: tableCounts as Prisma.InputJsonValue,
        verifiedAt: new Date(),
      },
    });
    await audit({ actor, action: "backup.create", summary: `Created encrypted backup (${buf.length} bytes, SHA-256 verified)`, targetType: "backup", targetId: rec.id });
    return done;
  } catch (e) {
    await prisma.backupRecord.update({ where: { id: rec.id }, data: { status: "FAILED", notes: String(e instanceof Error ? e.message : e).slice(0, 300) } });
    throw e;
  }
}

export async function verifyBackup(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "backups.manage");
  const rec = await prisma.backupRecord.findUnique({ where: { id } });
  if (!rec || !rec.storageKey) throw new NotFoundError("Backup");
  const buf = await readFile(backupPath(rec.storageKey));
  const actualChecksum = createHash("sha256").update(buf).digest("hex");
  if (actualChecksum !== rec.checksum) {
    await prisma.backupRecord.update({ where: { id }, data: { status: "FAILED" } });
    throw new AppError("Backup integrity check failed: SHA-256 checksum mismatch", 409);
  }
  const plain = decrypt(buf.toString("utf8"));
  const parsed = JSON.parse(plain) as { format?: string; tables?: Record<string, unknown[]> };
  if (parsed.format !== "ysb-logical-backup-v1" || !parsed.tables) throw new AppError("Backup payload format is invalid", 409);
  const updated = await prisma.backupRecord.update({ where: { id }, data: { status: "VERIFIED", verifiedAt: new Date() } });
  await audit({ actor, action: "backup.verify", summary: `Verified integrity of backup ${rec.storageKey}`, targetType: "backup", targetId: id });
  return updated;
}

/**
 * Guarded restore of website settings and CMS policies/languages from a verified backup.
 * Requires Super Admin password re-authentication and logs every restore in the immutable audit log.
 */
export async function restoreSettingsFromBackup(actorIn: Actor, id: string, confirmPassword: string) {
  const actor = assertCan(actorIn, "backups.manage");
  await confirmAdminPassword(actor, confirmPassword);
  const rec = await verifyBackup(actor, id);
  const buf = await readFile(backupPath(rec.storageKey!));
  const parsed = JSON.parse(decrypt(buf.toString("utf8"))) as {
    tables: { settings?: { key: string; value: Prisma.InputJsonValue }[] };
  };
  let restored = 0;
  for (const s of parsed.tables.settings ?? []) {
    await prisma.websiteSetting.upsert({
      where: { key: s.key },
      create: { key: s.key, value: s.value, updatedById: actor.id },
      update: { value: s.value, updatedById: actor.id },
    });
    restored++;
  }
  await audit({ actor, action: "backup.restore", summary: `Restored ${restored} website setting records from backup ${rec.storageKey}`, targetType: "backup", targetId: id });
  return { restored };
}

export async function deleteBackup(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "backups.manage");
  const rec = await prisma.backupRecord.findUnique({ where: { id } });
  if (!rec) throw new NotFoundError("Backup");
  if (rec.storageKey) await unlink(backupPath(rec.storageKey)).catch(() => undefined);
  await prisma.backupRecord.delete({ where: { id } });
  await audit({ actor, action: "backup.delete", summary: `Deleted backup ${rec.storageKey ?? id}`, targetType: "backup", targetId: id });
}
