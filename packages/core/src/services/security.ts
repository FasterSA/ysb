/**
 * Phase 6: Enterprise Security Monitoring, Session Control, Login History & Incident Records.
 */
import { prisma } from "@ysb/db";
import { audit } from "../audit";
import { verifyPassword } from "../auth";
import { AppError, ValidationError } from "../errors";
import { assertCan, type Actor } from "../rbac";

export async function listActiveSessions(actor: Actor) {
  assertCan(actor, "security.manage");
  return prisma.session.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    take: 100,
    select: {
      id: true,
      app: true,
      ip: true,
      userAgent: true,
      mfaVerified: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
      user: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
    },
  });
}

export async function revokeSession(actorIn: Actor, sessionId: string) {
  const actor = assertCan(actorIn, "security.manage");
  const s = await prisma.session.delete({ where: { id: sessionId }, include: { user: { select: { email: true } } } });
  await audit({ actor, action: "security.session_revoke", summary: `Revoked ${s.app} session for ${s.user.email}`, targetType: "session", targetId: sessionId });
}

export async function loginHistory(actor: Actor, take = 100) {
  assertCan(actor, "security.manage");
  return prisma.auditLog.findMany({
    where: { action: { in: ["auth.login", "auth.login_failed", "auth.2fa_failed", "auth.2fa_enabled", "auth.password_reset"] } },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function listSecurityIncidents(actor: Actor) {
  assertCan(actor, "security.manage");
  return prisma.securityIncident.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100 });
}

export async function createSecurityIncident(actorIn: Actor, input: { title?: string; severity?: string; details?: string }) {
  const actor = assertCan(actorIn, "security.manage");
  const title = String(input.title ?? "").trim().slice(0, 160);
  const details = String(input.details ?? "").trim().slice(0, 5000);
  const severity = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(String(input.severity)) ? String(input.severity) : "MEDIUM";
  if (title.length < 3 || details.length < 5) throw new ValidationError({ title: "Title and details are required" });
  const row = await prisma.securityIncident.create({ data: { title, severity, details, status: "OPEN", reportedById: actor.id } });
  await audit({ actor, action: "security.incident_create", summary: `Logged ${severity} security incident: ${title}`, targetType: "security_incident", targetId: row.id });
  return row;
}

export async function updateSecurityIncident(actorIn: Actor, id: string, status: "OPEN" | "INVESTIGATING" | "RESOLVED") {
  const actor = assertCan(actorIn, "security.manage");
  const row = await prisma.securityIncident.update({
    where: { id },
    data: { status, ...(status === "RESOLVED" ? { resolvedAt: new Date() } : { resolvedAt: null }) },
  });
  await audit({ actor, action: "security.incident_update", summary: `Security incident “${row.title}” → ${status}`, targetType: "security_incident", targetId: id });
  return row;
}

/** Re-authentication check for sensitive actions (rotating secrets, restoring backups, etc.). */
export async function confirmAdminPassword(actor: Actor, password: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.id }, select: { passwordHash: true } });
  const ok = await verifyPassword(user.passwordHash, String(password ?? ""));
  if (!ok) throw new AppError("Password confirmation failed", 403, "reauth_required");
}
