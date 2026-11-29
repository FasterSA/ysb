"use server";
import { approvals, automation, backups, cms, i18n, integrations, members, security } from "@ysb/core";
import { act, type ActionState } from "@/lib/action";
import { requireAdmin } from "@/lib/session";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const A = () => requireAdmin();

// ───────── Multilingual ─────────
export async function saveLanguage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      i18n.saveLanguage(a, {
        code: s(fd, "code"),
        name: s(fd, "name"),
        nativeName: s(fd, "nativeName"),
        direction: s(fd, "direction"),
        enabled: fd.get("enabled") !== "off",
        isDefault: fd.get("isDefault") === "on",
      }),
    { success: "Language saved", revalidate: ["/website/languages"] },
  );
}
export async function setDefaultLanguage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => i18n.setDefaultLanguage(a, s(fd, "code")), { success: "Default language updated", revalidate: ["/website/languages"] });
}
export async function toggleLanguage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => i18n.toggleLanguage(a, s(fd, "code"), s(fd, "enabled") === "1"), { success: "Language updated", revalidate: ["/website/languages"] });
}
export async function deleteLanguage(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => i18n.deleteLanguage(a, s(fd, "code")), { success: "Language deleted", revalidate: ["/website/languages"] });
}
export async function saveTranslation(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      i18n.saveTranslation(a, {
        languageCode: s(fd, "languageCode"),
        namespace: s(fd, "namespace"),
        entityId: s(fd, "entityId") || "global",
        field: s(fd, "field"),
        value: s(fd, "value"),
        status: s(fd, "status") || "COMPLETED",
        isMachine: fd.get("isMachine") === "on",
      }),
    { success: "Translation saved", revalidate: ["/website/languages"] },
  );
}
export async function deleteTranslation(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => i18n.deleteTranslation(a, s(fd, "id")), { success: "Translation deleted", revalidate: ["/website/languages"] });
}

// ───────── DAM Folders ─────────
export async function createMediaFolder(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.createMediaFolder(a, s(fd, "name"), s(fd, "parentId") || null), { success: "Folder created", revalidate: ["/media"] });
}
export async function deleteMediaFolder(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => cms.deleteMediaFolder(a, s(fd, "id")), { success: "Folder deleted", revalidate: ["/media"] });
}

// ───────── Staff, Roles & Approval Rules ─────────
export async function duplicateRole(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.duplicateRole(a, s(fd, "id")), { success: "Role duplicated", revalidate: ["/roles"] });
}
export async function toggleRoleDisabled(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => members.setRoleDisabled(a, s(fd, "id"), s(fd, "disabled") === "1"), { success: "Role status updated", revalidate: ["/roles"] });
}
export async function createStaffAccount(_: ActionState, fd: FormData) {
  const a = await A();
  let created: { email: string; tempPassword: string; roleName: string } | null = null;
  const r = await act(
    async () => {
      created = await members.createStaffAccount(a, { email: s(fd, "email"), fullName: s(fd, "fullName"), roleKey: s(fd, "roleKey") });
    },
    { revalidate: ["/staff", "/members"] },
  );
  if (r?.ok && created) {
    const c = created as { email: string; tempPassword: string; roleName: string };
    return { ok: true, message: `Staff account created for ${c.email} (${c.roleName}). One-time password: ${c.tempPassword}` };
  }
  return r;
}
export async function saveApprovalRule(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      approvals.saveApprovalRule(a, s(fd, "entityType"), {
        requireApproval: fd.get("requireApproval") === "on",
        stages: Number(s(fd, "stages")) || 1,
      }),
    { success: "Approval rule saved", revalidate: ["/staff"] },
  );
}

// ───────── Dashboard, Notifications & Workflows ─────────
export async function saveDashboardLayout(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    const widgets = JSON.parse(s(fd, "widgets")) as automation.WidgetConfig[];
    await automation.saveDashboardLayout(a, widgets);
  }, { success: "Dashboard layout saved", revalidate: ["/"] });
}
export async function saveNotificationTemplate(_: ActionState, fd: FormData) {
  const a = await A();
  return act(
    () =>
      automation.saveNotificationTemplate(a, s(fd, "id") || null, {
        key: s(fd, "key"),
        name: s(fd, "name"),
        channel: s(fd, "channel"),
        subject: s(fd, "subject"),
        body: s(fd, "body"),
        variables: s(fd, "variables").split(",").map((v) => v.trim()).filter(Boolean),
        active: fd.get("active") !== "off",
      }),
    { success: "Notification template saved", revalidate: ["/notifications"] },
  );
}
export async function sendCampaign(_: ActionState, fd: FormData) {
  const a = await A();
  let count = 0;
  const r = await act(
    async () => {
      const c = await automation.sendNotificationCampaign(a, {
        title: s(fd, "title"),
        channel: s(fd, "channel"),
        audience: s(fd, "audience"),
        body: s(fd, "body"),
        href: s(fd, "href") || undefined,
      });
      count = c.sentCount;
    },
    { revalidate: ["/notifications"] },
  );
  return r?.ok ? { ok: true, message: `Campaign sent to ${count} recipients` } : r;
}
export async function saveWorkflow(_: ActionState, fd: FormData) {
  const a = await A();
  return act(async () => {
    const condField = s(fd, "condField").trim();
    const conditions = condField ? [{ field: condField, op: (s(fd, "condOp") || "equals") as "equals", value: s(fd, "condValue") }] : [];
    const actions = [{ type: s(fd, "actionType"), params: { message: s(fd, "actionMessage"), target: s(fd, "actionTarget") } }];
    await automation.saveWorkflow(a, s(fd, "id") || null, {
      name: s(fd, "name"),
      description: s(fd, "description"),
      trigger: s(fd, "trigger"),
      conditions,
      actions,
      status: s(fd, "status") || "PUBLISHED",
      enabled: fd.get("enabled") === "on",
    });
  }, { success: "Workflow saved", revalidate: ["/workflows"] });
}
export async function toggleWorkflow(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => automation.toggleWorkflow(a, s(fd, "id"), s(fd, "enabled") === "1"), { success: "Workflow updated", revalidate: ["/workflows"] });
}
export async function simulateWorkflow(_: ActionState, fd: FormData) {
  const a = await A();
  let logText = "";
  const r = await act(
    async () => {
      const ctx = s(fd, "context") ? (JSON.parse(s(fd, "context")) as Record<string, unknown>) : {};
      const run = await automation.simulateWorkflow(a, s(fd, "id"), ctx);
      logText = (run.log as string[]).join(" | ");
    },
    { revalidate: ["/workflows"] },
  );
  return r?.ok ? { ok: true, message: `Simulation complete: ${logText}` } : r;
}
export async function deleteWorkflow(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => automation.deleteWorkflow(a, s(fd, "id")), { success: "Workflow deleted", revalidate: ["/workflows"] });
}

// ───────── Integrations, Webhooks & API Keys ─────────
export async function saveIntegration(_: ActionState, fd: FormData) {
  const a = await A();
  const key = s(fd, "key");
  const config: Record<string, string> = {};
  const secrets: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    if (k.startsWith("cfg_")) config[k.slice(4)] = v;
    if (k.startsWith("sec_")) secrets[k.slice(4)] = v;
  }
  return act(() => integrations.saveIntegration(a, key, { enabled: fd.get("enabled") === "on", config, secrets }), {
    success: "Integration settings saved (secrets encrypted at rest)",
    revalidate: ["/integrations"],
  });
}
export async function testIntegration(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => integrations.testIntegration(a, s(fd, "key")), { success: "Configuration verified", revalidate: ["/integrations"] });
}
export async function createWebhook(_: ActionState, fd: FormData) {
  const a = await A();
  let secret = "";
  const r = await act(
    async () => {
      const ep = await integrations.createWebhook(a, { name: s(fd, "name"), url: s(fd, "url"), events: fd.getAll("events").map(String) });
      secret = ep.signingSecret;
    },
    { revalidate: ["/integrations"] },
  );
  return r?.ok ? { ok: true, message: `Webhook created. Signing secret (shown once): ${secret}` } : r;
}
export async function deleteWebhook(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => integrations.deleteWebhook(a, s(fd, "id")), { success: "Webhook deleted", revalidate: ["/integrations"] });
}
export async function createApiKey(_: ActionState, fd: FormData) {
  const a = await A();
  let raw = "";
  const r = await act(
    async () => {
      const k = await integrations.createApiKey(a, { name: s(fd, "name"), scopes: fd.getAll("scopes").map(String) });
      raw = k.rawKey;
    },
    { revalidate: ["/integrations"] },
  );
  return r?.ok ? { ok: true, message: `API key created (shown once — copy now): ${raw}` } : r;
}
export async function revokeApiKey(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => integrations.revokeApiKey(a, s(fd, "id")), { success: "API key revoked", revalidate: ["/integrations"] });
}

// ───────── Security & Backups ─────────
export async function revokeSession(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => security.revokeSession(a, s(fd, "id")), { success: "Session revoked", revalidate: ["/security"] });
}
export async function createSecurityIncident(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => security.createSecurityIncident(a, { title: s(fd, "title"), severity: s(fd, "severity"), details: s(fd, "details") }), {
    success: "Security incident logged",
    revalidate: ["/security"],
  });
}
export async function updateSecurityIncident(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => security.updateSecurityIncident(a, s(fd, "id"), s(fd, "status") as "RESOLVED"), {
    success: "Incident updated",
    revalidate: ["/security"],
  });
}
export async function createBackup(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => backups.createBackup(a, s(fd, "notes")), { success: "Encrypted backup created and SHA-256 verified", revalidate: ["/backups"] });
}
export async function verifyBackup(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => backups.verifyBackup(a, s(fd, "id")), { success: "Backup integrity verified (SHA-256 + AES-256-GCM OK)", revalidate: ["/backups"] });
}
export async function restoreBackup(_: ActionState, fd: FormData) {
  const a = await A();
  let n = 0;
  const r = await act(
    async () => {
      n = (await backups.restoreSettingsFromBackup(a, s(fd, "id"), s(fd, "password"))).restored;
    },
    { revalidate: ["/backups", "/settings"] },
  );
  return r?.ok ? { ok: true, message: `Restored ${n} settings records from verified backup` } : r;
}
export async function deleteBackup(_: ActionState, fd: FormData) {
  const a = await A();
  return act(() => backups.deleteBackup(a, s(fd, "id")), { success: "Backup deleted", revalidate: ["/backups"] });
}
