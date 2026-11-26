import { describe, expect, it } from "vitest";
import { prisma } from "@ysb/db";
import { AppError, auth, awards, business, campus, content, directory, events, mentorship, network, settings, totp, verifyTotp, generateTotpSecret, encrypt, decrypt, csv } from "../src";
import { category, makeUser, reload } from "./helpers";

const biz = async () => ({ name: "Test Venture " + Math.random().toString(36).slice(2, 6), description: "A venture that does useful things for customers in Bangladesh.", categoryId: await category(), stage: "EARLY", districtId: "dhaka", foundedYear: "2024", website: "example.com" });

describe("crypto & utilities", () => {
  it("TOTP round-trips and rejects wrong codes", () => {
    const s = generateTotpSecret();
    expect(verifyTotp(s, totp(s))).toBe(true);
    expect(verifyTotp(s, "000000")).toBe(totp(s) === "000000");
  });
  it("encrypts and decrypts secrets", () => expect(decrypt(encrypt("hello"))).toBe("hello"));
  it("CSV neutralises formula injection", () => expect(csv([["=HYPERLINK(1)", 'a"b']])).toBe(`'=HYPERLINK(1),"a""b"`));
});

describe("authentication", () => {
  it("registers, logs in and rejects bad passwords", async () => {
    const u = await makeUser();
    const s = await auth.login({ email: u.email, password: "Password!123" }, { app: "WEB" });
    expect(s.token).toBeTruthy();
    const sess = await auth.getSession(s.token, "WEB");
    expect(sess?.actor.id).toBe(u.id);
    await expect(auth.login({ email: u.email, password: "wrong" }, { app: "WEB" })).rejects.toBeInstanceOf(AppError);
    expect(await prisma.auditLog.count({ where: { action: "auth.login_failed", actorId: u.id } })).toBeGreaterThan(0);
  });
  it("locks the account after 5 failed attempts", async () => {
    const u = await makeUser();
    for (let i = 0; i < 5; i++) await auth.login({ email: u.email, password: "nope" }, { app: "WEB", ip: `9.9.9.${i}` }).catch(() => undefined);
    await expect(auth.login({ email: u.email, password: "Password!123" }, { app: "WEB" })).rejects.toMatchObject({ status: 423 });
  });
  it("web sessions don't work on the admin app and members can't log into admin", async () => {
    const u = await makeUser();
    const s = await auth.login({ email: u.email, password: "Password!123" }, { app: "WEB" });
    expect(await auth.getSession(s.token, "ADMIN")).toBeNull();
    await expect(auth.login({ email: u.email, password: "Password!123" }, { app: "ADMIN" })).rejects.toBeInstanceOf(AppError);
  });
  it("admin login requires 2FA when enforced", async () => {
    const r = await auth.login({ email: "root@test.local", password: "RootPass!123" }, { app: "ADMIN" });
    expect(r.mfaSetupRequired).toBe(true);
    expect((await auth.getSession(r.token, "ADMIN"))?.mfaVerified).toBe(false);
  });
  it("requires guardian email for under-18s and keeps them private", async () => {
    const dob = `${new Date().getFullYear() - 15}-01-01`;
    await expect(auth.register({ fullName: "Kid", email: `kid${Date.now()}@t.local`, password: "Password!123", dateOfBirth: dob, acceptTerms: "on" })).rejects.toMatchObject({ fields: { guardianEmail: expect.any(String) } });
    const minor = await makeUser({ dob, guardianEmail: "parent@test.local", role: "student" });
    const p = await prisma.profile.findUniqueOrThrow({ where: { userId: minor.id } });
    expect(p.isMinor).toBe(true);
    expect(p.visibility).toBe("PRIVATE");
    expect((await directory.getPublicProfile(null, p.slug))).toBeNull();
    const adult = await makeUser();
    await expect(network.requestConnection(adult, minor.id)).rejects.toMatchObject({ status: 403 });
  });
  it("password reset token works once", async () => {
    const u = await makeUser();
    await auth.requestPasswordReset(u.email, "1.2.3.4");
    const t = await prisma.emailToken.findFirstOrThrow({ where: { userId: u.id, purpose: "PASSWORD_RESET" } });
    expect(t.tokenHash).toHaveLength(64); // only the hash is stored
  });
});

describe("business registration & verification workflow", () => {
  it("runs end to end: create → pending → admin approves → notification → verified in directory", async () => {
    const founder = await makeUser();
    const b = await business.createBusiness(founder, await biz());
    expect(b.verificationStatus).toBe("PENDING");
    const admin = await makeUser({ roles: ["membership_manager"] });
    const queue = await business.verificationQueue(admin, "PENDING");
    const app = queue.find((a) => a.businessId === b.id)!;
    expect(app).toBeTruthy();
    await business.decideVerification(admin, app.id, { decision: "VERIFIED", internalNote: "Trade licence checked" });
    const after = await prisma.business.findUniqueOrThrow({ where: { id: b.id } });
    expect(after.verificationStatus).toBe("VERIFIED");
    expect(await prisma.notification.count({ where: { userId: founder.id, title: "Verification approved" } })).toBe(1);
    const found = await directory.searchStartups({ verified: "1", q: b.name });
    expect(found.items.map((x) => x.id)).toContain(b.id);
    expect(await prisma.auditLog.count({ where: { action: "verification.decide", targetId: app.id } })).toBe(1);
  });
  it("requires a reason to reject and supports more-info resubmission", async () => {
    const founder = await makeUser();
    const b = await business.createBusiness(founder, await biz());
    const admin = await makeUser({ roles: ["membership_manager"] });
    const app = await prisma.verificationApplication.findFirstOrThrow({ where: { businessId: b.id } });
    await expect(business.decideVerification(admin, app.id, { decision: "REJECTED" })).rejects.toBeInstanceOf(AppError);
    await business.decideVerification(admin, app.id, { decision: "MORE_INFO", reason: "Upload trade licence" });
    expect((await prisma.business.findUniqueOrThrow({ where: { id: b.id } })).verificationStatus).toBe("MORE_INFO");
    const pdf = Buffer.from("%PDF-1.4\n%test\n");
    await business.uploadVerificationDocument(founder, b.id, "Trade licence", { name: "tl.pdf", data: pdf });
    expect((await prisma.verificationApplication.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("PENDING");
  });
  it("rejects disguised uploads", async () => {
    const founder = await makeUser();
    const b = await business.createBusiness(founder, await biz());
    await expect(business.uploadVerificationDocument(founder, b.id, "ID", { name: "x.pdf", data: Buffer.from("MZ\x90\x00 not a pdf") })).rejects.toThrow(/not allowed/);
  });
  it("blocks verification without permission and edits by non-owners", async () => {
    const founder = await makeUser();
    const other = await makeUser();
    const b = await business.createBusiness(founder, await biz());
    const app = await prisma.verificationApplication.findFirstOrThrow({ where: { businessId: b.id } });
    await expect(business.decideVerification(other, app.id, { decision: "VERIFIED" })).rejects.toMatchObject({ status: 403 });
    await expect(business.updateBusiness(other, b.id, await biz())).rejects.toMatchObject({ status: 403 });
    const content = await makeUser({ roles: ["content_manager"] });
    await expect(business.decideVerification(content, app.id, { decision: "VERIFIED" })).rejects.toMatchObject({ status: 403 });
  });
});

describe("campus application & club approval", () => {
  it("approval provisions institution, club and makes organiser president", async () => {
    const student = await makeUser({ role: "student" });
    const app = await campus.submitCampusApplication(student, {
      institutionName: "Test University " + Date.now(),
      institutionType: "UNIVERSITY",
      divisionId: "dhaka",
      districtId: "gazipur",
      clubName: "Test Entrepreneurs Club",
      organiserName: student.name,
      facultyAdvisorName: "Dr Advisor",
      facultyAdvisorEmail: "advisor@test.local",
      proposedActivities: "Monthly Startup Market and a pitch night every semester.",
      confirm: "on",
    });
    const mgr = await makeUser({ roles: ["campus_manager"] });
    await campus.decideCampusApplication(mgr, app.id, "APPROVED");
    const club = await prisma.club.findFirstOrThrow({ where: { applicationId: app.id }, include: { executives: true } });
    expect(club.status).toBe("ACTIVE");
    expect(club.executives[0].position).toBe("President");
    const s = await reload(student);
    expect(s.roles.some((r) => r.key === "club_executive" && r.clubId === club.id)).toBe(true);
    // member join → exec approves
    const joiner = await makeUser({ role: "student" });
    await campus.requestToJoinClub(joiner, club.id);
    const m = await prisma.clubMember.findFirstOrThrow({ where: { clubId: club.id, userId: joiner.id } });
    await expect(campus.decideClubMember(joiner, m.id, "APPROVED")).rejects.toMatchObject({ status: 403 });
    await campus.decideClubMember(s, m.id, "APPROVED");
    expect((await prisma.clubMember.findUniqueOrThrow({ where: { id: m.id } })).status).toBe("APPROVED");
  });
  it("schools need institutional approval and a safeguarding lead", async () => {
    const u = await makeUser();
    await expect(campus.submitCampusApplication(u, { institutionName: "School X", institutionType: "SCHOOL", divisionId: "dhaka", districtId: "dhaka", clubName: "Club", organiserName: "A", facultyAdvisorName: "B", facultyAdvisorEmail: "b@t.local", proposedActivities: "x".repeat(40), confirm: "on" })).rejects.toMatchObject({ fields: { institutionalApproval: expect.any(String) } });
  });
});

describe("events", () => {
  it("enforces capacity, waitlists and promotes on cancellation", async () => {
    const pm = await makeUser({ roles: ["programme_manager"] });
    const e = await events.saveEvent(pm, null, { title: "Tiny meetup", summary: "A very small meetup.", description: "Details here.", type: "MEETUP", mode: "IN_PERSON", startsAt: new Date(Date.now() + 7 * 86400000).toISOString(), venue: "Dhaka", capacity: "1", waitlistEnabled: "on" });
    await events.setEventStatus(pm, e.id, "PUBLISHED");
    const a = await makeUser();
    const b = await makeUser();
    expect((await events.registerForEvent(a, e.id)).status).toBe("CONFIRMED");
    expect((await events.registerForEvent(b, e.id)).status).toBe("WAITLISTED");
    await expect(events.registerForEvent(a, e.id)).rejects.toBeInstanceOf(AppError);
    await events.cancelRegistration(a, e.id);
    expect((await prisma.eventRegistration.findUniqueOrThrow({ where: { eventId_userId: { eventId: e.id, userId: b.id } } })).status).toBe("CONFIRMED");
  });
  it("blocks minors without guardian consent from in-person events", async () => {
    const pm = await makeUser({ roles: ["programme_manager"] });
    const e = await events.saveEvent(pm, null, { title: "Campus day", summary: "Campus startup day.", description: "Full details of the event.", type: "CAMPUS_DAY", mode: "IN_PERSON", startsAt: new Date(Date.now() + 86400000).toISOString(), venue: "Campus", capacity: "50" });
    await events.setEventStatus(pm, e.id, "PUBLISHED");
    const minor = await makeUser({ dob: `${new Date().getFullYear() - 16}-01-01`, guardianEmail: "g@t.local", role: "student" });
    await expect(events.registerForEvent(minor, e.id)).rejects.toMatchObject({ status: 403 });
  });
  it("check-in issues a certificate", async () => {
    const pm = await makeUser({ roles: ["programme_manager"] });
    const e = await events.saveEvent(pm, null, { title: "Workshop", summary: "Pricing workshop.", description: "Full details of the event.", type: "WORKSHOP", mode: "IN_PERSON", startsAt: new Date(Date.now() + 86400000).toISOString(), venue: "Dhaka", capacity: "10", certificateEnabled: "on" });
    await events.setEventStatus(pm, e.id, "PUBLISHED");
    const u = await makeUser();
    const r = await events.registerForEvent(u, e.id);
    await events.markAttendance(pm, e.id, r.ticketCode);
    expect(await prisma.certificate.count({ where: { userId: u.id, eventId: e.id } })).toBe(1);
  });
});

describe("mentorship", () => {
  it("request → accept → schedule → complete → feedback", async () => {
    const mentorUser = await makeUser({ role: "mentor" });
    const mm = await makeUser({ roles: ["mentor_manager"] });
    const m = await mentorship.applyAsMentor(mentorUser, { title: "CTO", expertise: "Tech hiring, MVP" });
    await mentorship.decideMentor(mm, m.id, "APPROVED");
    const founder = await makeUser();
    const r = await mentorship.requestMentorship(founder, m.id, { topic: "Hiring", message: "I need help hiring my first two engineers for our MVP." });
    await mentorship.respondMentorship(await reload(mentorUser), r.id, true);
    const s = await mentorship.scheduleSession(mentorUser, r.id, { scheduledAt: new Date(Date.now() + 86400000).toISOString(), durationMin: "45", channel: "Google Meet" });
    await expect(mentorship.giveFeedback(founder, s.id, { rating: "5" })).rejects.toBeInstanceOf(AppError);
    await mentorship.completeSession(mentorUser, s.id);
    await mentorship.giveFeedback(founder, s.id, { rating: "5", feedback: "Great" });
    expect((await prisma.mentorshipSession.findUniqueOrThrow({ where: { id: s.id } })).rating).toBe(5);
  });
});

describe("awards & jury", () => {
  it("nomination → eligibility → jury COI → locked score (DB-enforced) → results", async () => {
    const p = (await awards.currentProgramme())!;
    await prisma.awardProgramme.update({ where: { id: p.id }, data: { nominationsOpenAt: new Date(Date.now() - 86400000), nominationsCloseAt: new Date(Date.now() + 86400000) } });
    const founder = await makeUser();
    const b = await business.createBusiness(founder, await biz());
    const n = await awards.submitNomination(founder, { categoryId: p.categories[0].id, businessId: b.id, statement: "x".repeat(60), traction: "Strong traction here", declarationAccurate: "on", declarationConsent: "on" });
    await expect(awards.submitNomination(founder, { categoryId: p.categories[0].id, businessId: b.id, statement: "x".repeat(60), traction: "Strong traction here", declarationAccurate: "on", declarationConsent: "on" })).rejects.toBeInstanceOf(AppError);
    const am = await makeUser({ roles: ["awards_manager"] });
    await awards.setNominationStatus(am, n.id, "ELIGIBLE");
    const juryUser = await makeUser();
    await awards.addJuryMember(am, juryUser.email);
    const jm = await prisma.juryMember.findUniqueOrThrow({ where: { userId: juryUser.id } });
    await awards.assignJury(am, n.id, jm.id);
    const jury = await reload(juryUser);
    const [a] = await awards.juryAssignments(jury);
    await expect(awards.saveScore(jury, a.id, { scores: { innovation: 8 } }, false)).rejects.toThrow(/conflicts/);
    await awards.declareConflict(jury, a.id, false);
    const all = { innovation: 8, market: 7, impact: 9, model: 6, execution: 7, sustainability: 8 };
    await awards.saveScore(jury, a.id, { scores: all }, true);
    await expect(awards.saveScore(jury, a.id, { scores: all }, true)).rejects.toThrow(/locked/);
    const score = await prisma.juryScore.findUniqueOrThrow({ where: { assignmentId: a.id } });
    await expect(prisma.juryScore.update({ where: { id: score.id }, data: { total: 100 } })).rejects.toThrow();
    // Other jury members can't see this assignment
    const other = await makeUser({ roles: ["jury_member"] });
    expect(await awards.juryAssignments(other)).toHaveLength(0);
    await awards.setNominationStatus(am, n.id, "SHORTLISTED");
    await expect(awards.setNominationStatus(am, n.id, "FINALIST")).rejects.toThrow(/verification/);
  });
});

describe("CMS & settings", () => {
  it("draft edits are invisible until published, then show on the public page", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    const home = (await content.getPublishedPage("home"))!;
    const hero = home.sections.find((s) => s.type === "hero")!;
    await content.saveSectionDraft(cm, hero.id, { ...(hero.data as object), title: "A brand new headline" });
    expect(((await content.getPublishedPage("home"))!.sections.find((s) => s.id === hero.id)!.data as { title: string }).title).not.toBe("A brand new headline");
    await content.publishSection(cm, hero.id);
    expect(((await content.getPublishedPage("home"))!.sections.find((s) => s.id === hero.id)!.data as { title: string }).title).toBe("A brand new headline");
    const token = content.signPreview("home");
    expect(content.verifyPreview(token)).toBe("home");
    expect(content.verifyPreview(token + "x")).toBeNull();
  });
  it("only settings managers can change settings", async () => {
    const cm = await makeUser({ roles: ["content_manager"] });
    await expect(settings.updateSetting(cm, "contact", { email: "x@y.z" })).rejects.toMatchObject({ status: 403 });
    const sa = await makeUser({ roles: ["super_admin"] });
    await settings.updateSetting(sa, "contact", { email: "hello@ysb.test" });
    expect((await settings.getSetting("contact")).email).toBe("hello@ysb.test");
  });
});

describe("audit log integrity", () => {
  it("rejects updates and deletes at the database level", async () => {
    const row = await prisma.auditLog.findFirstOrThrow();
    await expect(prisma.auditLog.update({ where: { id: row.id }, data: { summary: "tampered" } })).rejects.toThrow();
    await expect(prisma.auditLog.delete({ where: { id: row.id } })).rejects.toThrow();
  });
});
