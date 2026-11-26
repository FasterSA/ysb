import { hash, verify } from "@node-rs/argon2";
import { prisma, type SessionApp } from "@ysb/db";
import { audit } from "./audit";
import { decrypt, encrypt, generateTotpSecret, randomToken, sha256, totpUri, verifyTotp } from "./crypto";
import { sendEmail } from "./email";
import { env } from "./env";
import { AppError, ForbiddenError, UnauthorizedError, ValidationError } from "./errors";
import { rateLimit } from "./ratelimit";
import { loadActor, type Actor } from "./rbac";
import { getSetting } from "./services/settings";
import { slugify, uniqueSlug } from "./util";
import { ageFrom, loginSchema, parse, registerSchema, resetSchema } from "./validation";

const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (p: string) => hash(p, ARGON);
export const verifyPassword = (h: string, p: string) => verify(h, p).catch(() => false);

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

// ── Registration & email verification ──

export async function register(input: unknown, ctx: { ip?: string } = {}) {
  await rateLimit(`register:${ctx.ip ?? "unknown"}`, 10, 3600);
  const reg = await getSetting("registration");
  if (!reg.open) throw new AppError("Public registration is currently closed", 403, "registration_closed");
  const v = parse(registerSchema, input);
  const dob = new Date(v.dateOfBirth);
  const isMinor = ageFrom(dob) < 18;
  if (isMinor && !reg.allowMinors) throw new ValidationError({ dateOfBirth: "Registration for members under 18 is currently closed" });
  if (await prisma.user.findUnique({ where: { email: v.email } }))
    throw new ValidationError({ email: "An account with this email already exists" });

  const role = await prisma.role.findUnique({ where: { key: v.primaryRole } });
  const user = await prisma.user.create({
    data: {
      email: v.email,
      passwordHash: await hashPassword(v.password),
      profile: {
        create: {
          slug: await uniqueSlug(slugify(v.fullName), (s) => prisma.profile.findUnique({ where: { slug: s } }).then(Boolean)),
          fullName: v.fullName,
          dateOfBirth: dob,
          isMinor,
          guardianName: isMinor ? v.guardianName : null,
          guardianEmail: isMinor ? v.guardianEmail : null,
          districtId: v.districtId ?? null,
          divisionId: v.districtId ? (await prisma.district.findUnique({ where: { id: v.districtId } }))?.divisionId : null,
          primaryRole: v.primaryRole,
          // Minors are private by default and never listed in public search.
          visibility: isMinor ? "PRIVATE" : "MEMBERS",
          showInDirectory: !isMinor,
        },
      },
      notificationPref: { create: {} },
      ...(role ? { roles: { create: { roleId: role.id } } } : {}),
      ...(v.primaryRole === "founder" ? { founder: { create: { founderType: "Founder" } } } : {}),
    },
  });
  const mail = await issueEmailVerification(user.id, user.email);
  if (isMinor && v.guardianEmail) await requestGuardianConsent(user.id);
  await audit({ actor: { id: user.id, email: user.email }, action: "auth.register", summary: `Registered as ${v.primaryRole}`, targetType: "user", targetId: user.id, ip: ctx.ip });
  return { userId: user.id, emailSent: mail.sent, isMinor };
}

export async function issueEmailVerification(userId: string, email: string) {
  const token = randomToken();
  await prisma.emailToken.create({ data: { userId, purpose: "EMAIL_VERIFY", tokenHash: sha256(token), expiresAt: new Date(Date.now() + 48 * 3600_000) } });
  return sendEmail(email, "Verify your Youth Startup Bangladesh account", `Welcome to YSB.\n\nConfirm your email address:\n${env.appUrl}/verify-email?token=${token}\n\nThis link expires in 48 hours.`);
}

export async function verifyEmail(token: string) {
  const t = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!t || t.purpose !== "EMAIL_VERIFY" || t.usedAt || t.expiresAt < new Date()) throw new AppError("This verification link is invalid or has expired");
  await prisma.$transaction([
    prisma.emailToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date(), status: "ACTIVE" } }),
  ]);
  return t.userId;
}

async function requestGuardianConsent(userId: string) {
  const p = await prisma.profile.findUnique({ where: { userId } });
  if (!p?.guardianEmail) return;
  const token = randomToken();
  await prisma.emailToken.create({ data: { userId, purpose: "EMAIL_VERIFY", tokenHash: sha256("guardian:" + token), expiresAt: new Date(Date.now() + 14 * 86400_000) } });
  await sendEmail(
    p.guardianEmail,
    "Guardian consent requested — Youth Startup Bangladesh",
    `${p.fullName} has registered with Youth Startup Bangladesh.\n\nMembers under 18 need guardian consent to take part in in-person events. To give consent, open:\n${env.appUrl}/guardian-consent?token=${token}\n\nIf you did not expect this, you can ignore this email.`,
  );
}

export async function giveGuardianConsent(token: string) {
  const t = await prisma.emailToken.findUnique({ where: { tokenHash: sha256("guardian:" + token) } });
  if (!t || t.usedAt || t.expiresAt < new Date()) throw new AppError("This consent link is invalid or has expired");
  await prisma.$transaction([
    prisma.emailToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.profile.update({ where: { userId: t.userId }, data: { guardianConsentAt: new Date() } }),
  ]);
  await audit({ action: "safeguarding.guardian_consent", summary: "Guardian consent recorded", targetType: "user", targetId: t.userId });
}

// ── Login / sessions ──

export type LoginResult = { token: string; expiresAt: Date; needsMfa: boolean; mfaSetupRequired: boolean };

export async function login(input: unknown, opts: { app: SessionApp; ip?: string; userAgent?: string }): Promise<LoginResult> {
  const { email, password } = parse(loginSchema, input);
  await rateLimit(`login:ip:${opts.ip ?? "unknown"}`, 30, 900);
  await rateLimit(`login:email:${email}`, 10, 900);
  const user = await prisma.user.findUnique({ where: { email } });
  const fail = async (reason: string) => {
    await audit({ actor: user ? { id: user.id, email } : null, action: "auth.login_failed", summary: `Failed ${opts.app.toLowerCase()} login: ${reason}`, meta: { email }, ip: opts.ip });
    throw new UnauthorizedError("Email or password is incorrect");
  };
  if (!user || user.deletedAt) {
    await verifyPassword("$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$2l5Hk3Xk2a4bK0nE4m3k8u7xQf0T1o3VtX1b7Cz9wQ0", password); // timing equalisation
    return fail("unknown email");
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new AppError(`Account temporarily locked. Try again after ${user.lockedUntil.toLocaleTimeString("en-GB")}.`, 423, "locked");
  if (!(await verifyPassword(user.passwordHash, password))) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
    });
    return fail("wrong password");
  }
  if (user.status === "SUSPENDED") throw new ForbiddenError("This account is suspended. Contact member support.");
  if (user.status === "DEACTIVATED") throw new ForbiddenError("This account is deactivated.");

  let needsMfa = false;
  let mfaSetupRequired = false;
  if (opts.app === "ADMIN") {
    const actor = await loadActor(user.id);
    if (!actor?.permissions.has("admin.access")) {
      await fail("no admin access");
    }
    const sec = await getSetting("security");
    needsMfa = !!user.totpEnabledAt;
    mfaSetupRequired = !user.totpEnabledAt && sec.requireAdmin2fa;
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const s = await createSession(user.id, opts.app, { ip: opts.ip, userAgent: opts.userAgent, mfaVerified: !needsMfa && !mfaSetupRequired });
  await audit({ actor: { id: user.id, email: user.email }, action: "auth.login", summary: `Logged in to ${opts.app === "ADMIN" ? "Admin Panel" : "website"}`, ip: opts.ip });
  return { ...s, needsMfa, mfaSetupRequired };
}

export async function createSession(userId: string, app: SessionApp, o: { ip?: string; userAgent?: string; mfaVerified?: boolean } = {}) {
  const token = randomToken(32);
  const ms = app === "ADMIN" ? env.adminSessionHours * 3600_000 : env.sessionDays * 86400_000;
  const expiresAt = new Date(Date.now() + ms);
  await prisma.session.create({
    data: { userId, app, tokenHash: sha256(token), expiresAt, ip: o.ip, userAgent: o.userAgent?.slice(0, 300), mfaVerified: o.mfaVerified ?? true },
  });
  return { token, expiresAt };
}

export type SessionContext = { sessionId: string; actor: Actor; mfaVerified: boolean };

export async function getSession(token: string | undefined, app: SessionApp): Promise<SessionContext | null> {
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) } });
  if (!s || s.app !== app || s.expiresAt < new Date()) return null;
  const actor = await loadActor(s.userId);
  if (!actor) return null;
  if (Date.now() - s.lastSeenAt.getTime() > 5 * 60_000) {
    await prisma.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return { sessionId: s.id, actor, mfaVerified: s.mfaVerified };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

export async function revokeAllSessions(userId: string) {
  await prisma.session.deleteMany({ where: { userId } });
}

// ── Password reset ──

export async function requestPasswordReset(emailRaw: string, ip?: string) {
  const email = String(emailRaw ?? "").trim().toLowerCase();
  await rateLimit(`reset:${ip ?? "unknown"}`, 5, 3600);
  const user = await prisma.user.findUnique({ where: { email } });
  // Always behave the same to avoid account enumeration.
  if (!user || user.deletedAt) return { emailConfigured: true };
  const token = randomToken();
  await prisma.emailToken.create({ data: { userId: user.id, purpose: "PASSWORD_RESET", tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) } });
  const r = await sendEmail(email, "Reset your YSB password", `Use this link to choose a new password (valid for 1 hour):\n${env.appUrl}/reset-password?token=${token}\n\nIf you didn't ask for this, ignore this email.`);
  await audit({ actor: { id: user.id, email }, action: "auth.password_reset_requested", summary: "Password reset requested", ip });
  return { emailConfigured: r.sent || r.reason !== "Email provider is not configured" };
}

export async function resetPassword(input: unknown) {
  const v = parse(resetSchema, input);
  const t = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(v.token) } });
  if (!t || t.purpose !== "PASSWORD_RESET" || t.usedAt || t.expiresAt < new Date()) throw new AppError("This reset link is invalid or has expired");
  await prisma.$transaction([
    prisma.emailToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: t.userId }, data: { passwordHash: await hashPassword(v.password), failedLogins: 0, lockedUntil: null } }),
    prisma.session.deleteMany({ where: { userId: t.userId } }),
  ]);
  await audit({ actor: { id: t.userId, email: "" }, action: "auth.password_reset", summary: "Password reset completed", targetType: "user", targetId: t.userId });
}

export async function changePassword(userId: string, current: string, next: string) {
  if (!next || next.length < 8) throw new ValidationError({ newPassword: "Use at least 8 characters" });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(user.passwordHash, current))) throw new ValidationError({ currentPassword: "Current password is incorrect" });
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  await audit({ actor: { id: userId, email: user.email }, action: "auth.password_changed", summary: "Password changed" });
}

// ── Admin two-factor authentication (TOTP) ──

export async function beginTotpSetup(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.totpEnabledAt) throw new AppError("Two-factor authentication is already enabled");
  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: userId }, data: { totpSecret: encrypt(secret) } });
  return { secret, uri: totpUri(secret, user.email) };
}

export async function confirmTotpSetup(userId: string, sessionId: string, code: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecret) throw new AppError("Start setup first");
  if (!verifyTotp(decrypt(user.totpSecret), code)) throw new ValidationError({ code: "That code didn't match. Check your device time and try again." });
  await prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: new Date() } });
  await prisma.session.update({ where: { id: sessionId }, data: { mfaVerified: true } });
  await audit({ actor: { id: userId, email: user.email }, action: "auth.2fa_enabled", summary: "Enabled two-factor authentication" });
}

export async function verifyMfa(userId: string, sessionId: string, code: string, ip?: string) {
  await rateLimit(`mfa:${userId}`, 8, 900);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecret || !user.totpEnabledAt) throw new AppError("Two-factor authentication is not set up");
  if (!verifyTotp(decrypt(user.totpSecret), code)) {
    await audit({ actor: { id: userId, email: user.email }, action: "auth.2fa_failed", summary: "Incorrect 2FA code", ip });
    throw new ValidationError({ code: "Incorrect code" });
  }
  await prisma.session.update({ where: { id: sessionId }, data: { mfaVerified: true } });
}
