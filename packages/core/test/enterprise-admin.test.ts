import { describe, expect, it } from "vitest";
import { prisma } from "@ysb/db";
import { approvals, automation, backups, cms, i18n, integrations, members, security } from "../src";
import { makeUser, reload } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

describe("Phase 2 — Multilingual & Digital Asset Management (DAM)", () => {
  it("supports dynamic languages, translations with status gating and fallback to default language", async () => {
    const wa = await makeUser({ roles: ["website_admin"] });
    const ar = await i18n.saveLanguage(wa, { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl" });
    expect(ar.direction).toBe("rtl");

    await i18n.saveTranslation(wa, { languageCode: "en", namespace: "ui", entityId: "global", field: "hero.cta", value: "Join YSB", status: "COMPLETED" });
    await i18n.saveTranslation(wa, { languageCode: "ar", namespace: "ui", entityId: "global", field: "hero.cta", value: "انضم إلى YSB", status: "DRAFT" });
    // Draft translation must not leak publicly; falls back to English default.
    expect((await i18n.getTranslationsMap("ar", "ui"))["hero.cta"]).toBe("Join YSB");

    await i18n.saveTranslation(wa, { languageCode: "ar", namespace: "ui", entityId: "global", field: "hero.cta", value: "انضم إلى YSB", status: "COMPLETED" });
    expect((await i18n.getTranslationsMap("ar", "ui"))["hero.cta"]).toBe("انضم إلى YSB");

    const prog = await i18n.translationProgress(wa);
    expect(prog.some((p) => p.code === "ar" && p.completed >= 1)).toBe(true);
    await i18n.deleteLanguage(wa, "ar");
  });

  it("tracks DAM folders, tags, SHA-256 checksums, storage stats, and media versions on replace", async () => {
    const mm = await makeUser({ roles: ["media_manager"] });
    const folder = await cms.createMediaFolder(mm, "Campaign 2027");
    const asset = await cms.uploadMedia(mm, { name: "banner.png", data: PNG }, { alt: "Banner", category: "Brand", folderId: folder.id, tags: "hero, summit" });
    expect(asset.checksum).toBeTruthy();
    expect(asset.tags).toEqual(["hero", "summit"]);
    expect(asset.version).toBe(1);

    await cms.replaceMedia(mm, asset.id, { data: PNG });
    const updated = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: asset.id }, include: { versions: true } });
    expect(updated.version).toBe(2);
    expect(updated.versions.length).toBe(1);

    const stats = await cms.mediaStorageStats(mm);
    expect(stats.totalFiles).toBeGreaterThanOrEqual(1);
    await cms.deleteMedia(mm, asset.id);
    await cms.deleteMediaFolder(mm, folder.id);
  });
});

describe("Phase 3 — Custom RBAC, Privilege-Escalation Guard, Staff & Approval Rules", () => {
  it("blocks privilege escalation (Audit B1), supports role duplicate/disable, staff creation and approval rules", async () => {
    const sa = await makeUser({ roles: ["super_admin"] });
    // Create a custom role with roles.manage but WITHOUT settings.manage.
    await members.saveRole(sa, null, { key: "delegated_hr", name: "Delegated HR", isStaff: true, permissions: ["admin.access", "members.view", "roles.manage"] });
    const hr = await makeUser({ roles: ["delegated_hr"] });

    // HR must NOT be able to create a role containing settings.manage (privilege escalation).
    await expect(members.saveRole(hr, null, { name: "Escalated", permissions: ["admin.access", "settings.manage"] })).rejects.toMatchObject({ status: 403 });
    // HR must NOT be able to modify their own roles.
    await expect(members.setMemberRoles(hr, hr.id, ["delegated_hr", "editor"])).rejects.toMatchObject({ status: 403 });

    const roleRow = await prisma.role.findUniqueOrThrow({ where: { key: "delegated_hr" } });
    await members.setRoleDisabled(sa, roleRow.id, true);
    const reloadedHr = await reload(hr);
    expect(reloadedHr.permissions.has("roles.manage")).toBe(false);

    const staff = await members.createStaffAccount(sa, { email: `staff-${Date.now()}@ysb.local`, fullName: "New Staff", roleKey: "editor" });
    expect(staff.tempPassword).toMatch(/^YSB-/);

    const rule = await approvals.saveApprovalRule(sa, "news", { requireApproval: true, stages: 2 });
    expect(rule.stages).toBe(2);
  });
});

describe("Phase 5 — Customizable Dashboard, Notifications & Workflow Builder", () => {
  it("persists per-user dashboard layout, sends notification campaigns, and simulates workflows", async () => {
    const sa = await makeUser({ roles: ["super_admin"] });
    const saved = await automation.saveDashboardLayout(sa, [
      { id: "w1", type: "kpis", size: "lg", visible: true },
      { id: "w2", type: "recent_activity", size: "md", visible: false },
    ]);
    expect(saved.length).toBe(2);
    expect((await automation.getDashboardLayout(sa))[1].visible).toBe(false);

    const tpl = await automation.saveNotificationTemplate(sa, null, { key: "welcome_test", name: "Welcome", channel: "IN_APP", subject: "Welcome", body: "Hello {{name}}" });
    expect(tpl.key).toBe("welcome_test");

    const wf = await automation.saveWorkflow(sa, null, {
      name: "Notify reviewers",
      trigger: "content.submitted",
      conditions: [{ field: "kind", op: "equals", value: "page" }],
      actions: [{ type: "send_notification", params: { target: "reviewer", message: "Review needed" } }],
      status: "PUBLISHED",
      enabled: true,
    });
    const run = await automation.simulateWorkflow(sa, wf.id, { kind: "page" });
    expect(run.status).toBe("SIMULATED");
    expect((run.log as string[]).some((l) => l.includes("MATCHED"))).toBe(true);
  });
});

describe("Phase 6 & 7 — Integration Hub, Security Center & Encrypted Backups", () => {
  it("encrypts integration secrets at rest, blocks payment activation, creates webhooks/API keys, and verifies encrypted backups", async () => {
    const sa = await makeUser({ roles: ["super_admin"] });

    // Payment provider activation is blocked while financial management is a pending decision.
    await expect(integrations.saveIntegration(sa, "bkash", { enabled: true, config: { sandbox: "sandbox" }, secrets: { appKey: "k", appSecret: "s" } })).rejects.toMatchObject({ status: 409 });

    const res = await integrations.saveIntegration(sa, "resend", { enabled: true, config: { from: "noreply@ysb.org" }, secrets: { apiKey: "re_test_secret_123" } });
    expect(res.status).toBe("CONFIGURED");
    const list = await integrations.listIntegrations(sa);
    const resend = list.find((i) => i.key === "resend");
    expect(resend?.configuredSecrets).toEqual(["apiKey"]);
    expect(JSON.stringify(resend)).not.toContain("re_test_secret_123"); // secret never leaked!

    const wh = await integrations.createWebhook(sa, { name: "CRM", url: "https://example.org/hook", events: ["user.registered"] });
    expect(wh.signingSecret).toMatch(/^whsec_/);
    expect(integrations.signWebhookPayload(wh.signingSecret, "{}")).toHaveLength(64);

    const apiKey = await integrations.createApiKey(sa, { name: "Mobile", scopes: ["read:public"] });
    expect(apiKey.rawKey).toMatch(/^ysb_live_/);
    await integrations.revokeApiKey(sa, apiKey.id);

    const inc = await security.createSecurityIncident(sa, { title: "Test brute force", severity: "HIGH", details: "Blocked IP range" });
    await security.updateSecurityIncident(sa, inc.id, "RESOLVED");

    const bk = await backups.createBackup(sa, "Automated test snapshot");
    expect(bk.status).toBe("VERIFIED");
    expect(bk.checksum).toHaveLength(64);
    const verified = await backups.verifyBackup(sa, bk.id);
    expect(verified.status).toBe("VERIFIED");

    // Guarded restore requires correct admin password
    await expect(backups.restoreSettingsFromBackup(sa, bk.id, "WrongPass")).rejects.toMatchObject({ status: 403 });
    const restored = await backups.restoreSettingsFromBackup(sa, bk.id, "Password!123");
    expect(restored.restored).toBeGreaterThanOrEqual(0);
    await backups.deleteBackup(sa, bk.id);
  });
});
