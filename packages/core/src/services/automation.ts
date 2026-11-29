/**
 * Phase 5: Customizable Admin Dashboard, Notification Automation & Visual Workflow Builder.
 * Workflows use safe, predefined triggers, conditions, and actions (no arbitrary JS or shell execution).
 */
import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { notify } from "../notify";
import { assertCan, type Actor } from "../rbac";

// ───────── Customizable Admin Dashboard ─────────

export type WidgetConfig = { id: string; type: string; size: "sm" | "md" | "lg"; visible: boolean };

export const AVAILABLE_WIDGETS: { type: string; label: string; description: string; perm: string; defaultSize: "sm" | "md" | "lg" }[] = [
  { type: "kpis", label: "Platform KPI overview", description: "Members, founders, startups, clubs, events", perm: "dashboard.view", defaultSize: "lg" },
  { type: "pending_queues", label: "Pending approvals & queues", description: "Verification, campus, moderation, inquiries, CMS review", perm: "dashboard.view", defaultSize: "md" },
  { type: "content_status", label: "CMS content status", description: "Live pages, drafts, scheduled items, stories", perm: "content.view", defaultSize: "md" },
  { type: "recent_activity", label: "Recent audit activity", description: "Latest administrative actions", perm: "audit.view", defaultSize: "md" },
  { type: "events_overview", label: "Upcoming events", description: "Next published events and registrations", perm: "events.manage", defaultSize: "md" },
  { type: "notification_stats", label: "Notification campaigns", description: "Recent campaigns and delivery counts", perm: "notifications.send", defaultSize: "sm" },
];

export function defaultWidgetsForActor(actor: Actor): WidgetConfig[] {
  return AVAILABLE_WIDGETS.filter((w) => actor.permissions.has(w.perm)).map((w, i) => ({
    id: `w-${i}-${w.type}`,
    type: w.type,
    size: w.defaultSize,
    visible: true,
  }));
}

export async function getDashboardLayout(actor: Actor): Promise<WidgetConfig[]> {
  assertCan(actor, "dashboard.view");
  const row = await prisma.dashboardLayout.findUnique({ where: { userId: actor.id } });
  const allowed = new Set(AVAILABLE_WIDGETS.filter((w) => actor.permissions.has(w.perm)).map((w) => w.type));
  if (!row) return defaultWidgetsForActor(actor);
  const saved = (Array.isArray(row.widgets) ? row.widgets : []) as WidgetConfig[];
  const filtered = saved.filter((w) => allowed.has(w.type));
  return filtered.length ? filtered : defaultWidgetsForActor(actor);
}

export async function saveDashboardLayout(actor: Actor, widgets: WidgetConfig[]) {
  assertCan(actor, "dashboard.view");
  const allowed = new Set(AVAILABLE_WIDGETS.filter((w) => actor.permissions.has(w.perm)).map((w) => w.type));
  const clean: WidgetConfig[] = widgets
    .filter((w) => allowed.has(w.type))
    .slice(0, 20)
    .map((w, i) => ({
      id: String(w.id || `w-${i}-${w.type}`).slice(0, 60),
      type: w.type,
      size: w.size === "sm" || w.size === "lg" ? w.size : "md",
      visible: w.visible !== false,
    }));
  await prisma.dashboardLayout.upsert({
    where: { userId: actor.id },
    create: { userId: actor.id, widgets: clean as unknown as Prisma.InputJsonValue },
    update: { widgets: clean as unknown as Prisma.InputJsonValue },
  });
  return clean;
}

// ───────── Notification Templates & Campaigns ─────────

export async function listNotificationTemplates(actor: Actor) {
  assertCan(actor, "notifications.send");
  return prisma.notificationTemplate.findMany({ orderBy: { key: "asc" } });
}

export async function saveNotificationTemplate(
  actorIn: Actor,
  id: string | null,
  input: { key?: string; name?: string; channel?: string; subject?: string; body?: string; variables?: string[]; active?: boolean },
) {
  const actor = assertCan(actorIn, "notifications.send");
  const key = String(input.key ?? "").trim().toLowerCase().replace(/[^a-z0-9_.-]+/g, "_").slice(0, 60);
  const name = String(input.name ?? "").trim().slice(0, 120);
  const channel = ["IN_APP", "EMAIL", "SMS", "PUSH"].includes(String(input.channel)) ? String(input.channel) : "IN_APP";
  const subject = String(input.subject ?? "").trim().slice(0, 160);
  const body = String(input.body ?? "").trim().slice(0, 5000);
  if (key.length < 2) throw new ValidationError({ key: "Provide a template key" });
  if (name.length < 2) throw new ValidationError({ name: "Provide a template name" });
  if (subject.length < 2 || body.length < 5) throw new ValidationError({ body: "Subject and body are required" });
  const variables = (input.variables ?? []).map((v) => v.trim()).filter(Boolean).slice(0, 20);
  const row = id
    ? await prisma.notificationTemplate.update({ where: { id }, data: { name, channel, subject, body, variables, active: input.active !== false } })
    : await prisma.notificationTemplate.upsert({ where: { key }, create: { key, name, channel, subject, body, variables, active: input.active !== false }, update: { name, channel, subject, body, variables, active: input.active !== false } });
  await audit({ actor, action: "notifications.template_save", summary: `Saved notification template “${name}” (${channel})`, targetType: "notification_template", targetId: row.id });
  return row;
}

export async function listNotificationCampaigns(actor: Actor) {
  assertCan(actor, "notifications.send");
  return prisma.notificationCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
}

export async function sendNotificationCampaign(
  actorIn: Actor,
  input: { title?: string; channel?: string; audience?: string; body?: string; templateKey?: string; href?: string },
) {
  const actor = assertCan(actorIn, "notifications.send");
  const title = String(input.title ?? "").trim().slice(0, 140);
  const body = String(input.body ?? "").trim().slice(0, 2000);
  const channel = ["IN_APP", "EMAIL", "SMS", "PUSH"].includes(String(input.channel)) ? String(input.channel) : "IN_APP";
  const audience = String(input.audience ?? "all").trim().slice(0, 60) || "all";
  if (title.length < 3 || body.length < 5) throw new ValidationError({ title: "Title and message body are required" });

  const users = await prisma.user.findMany({
    where: { status: "ACTIVE", deletedAt: null, ...(audience !== "all" ? { roles: { some: { role: { key: audience } } } } : {}) },
    select: { id: true },
  });

  let sentCount = 0;
  let failedCount = 0;
  for (const u of users) {
    try {
      const r = await notify(u.id, "announcement", title, body, input.href || undefined);
      if (r) sentCount++;
    } catch {
      failedCount++;
    }
  }
  const campaign = await prisma.notificationCampaign.create({
    data: {
      title,
      channel,
      audience,
      templateKey: input.templateKey || null,
      body,
      status: failedCount > 0 && sentCount === 0 ? "FAILED" : "SENT",
      sentAt: new Date(),
      sentCount,
      failedCount,
      createdById: actor.id,
    },
  });
  await audit({ actor, action: "notifications.campaign_send", summary: `Sent campaign “${title}” to ${sentCount} members (${audience})`, targetType: "campaign", targetId: campaign.id });
  return campaign;
}

// ───────── Visual Workflow & Business Rules Builder ─────────

export const WORKFLOW_TRIGGERS = [
  { key: "user.registered", label: "User registered" },
  { key: "user.email_verified", label: "Email verified" },
  { key: "application.submitted", label: "Application submitted" },
  { key: "application.status_changed", label: "Application status changed" },
  { key: "content.submitted", label: "Content submitted for review" },
  { key: "content.approved", label: "Content approved" },
  { key: "event.registered", label: "Event registered" },
  { key: "certificate.issued", label: "Certificate issued" },
] as const;

export const WORKFLOW_ACTIONS = [
  { key: "send_notification", label: "Send in-app notification" },
  { key: "assign_reviewer", label: "Assign reviewer / escalate" },
  { key: "create_audit_note", label: "Record audit note" },
  { key: "request_info", label: "Request more information" },
] as const;

export type WorkflowCondition = { field: string; op: "equals" | "not_equals" | "contains"; value: string };
export type WorkflowAction = { type: string; params: Record<string, string> };

const TRIGGER_KEYS = new Set<string>(WORKFLOW_TRIGGERS.map((t) => t.key));
const ACTION_KEYS = new Set<string>(WORKFLOW_ACTIONS.map((a) => a.key));

export async function listWorkflows(actor: Actor) {
  assertCan(actor, "workflows.manage");
  return prisma.workflow.findMany({
    orderBy: [{ enabled: "desc" }, { updatedAt: "desc" }],
    include: { runs: { orderBy: { createdAt: "desc" }, take: 5 }, _count: { select: { runs: true } } },
  });
}

export async function saveWorkflow(
  actorIn: Actor,
  id: string | null,
  input: { name?: string; description?: string; trigger?: string; conditions?: WorkflowCondition[]; actions?: WorkflowAction[]; enabled?: boolean; status?: string },
) {
  const actor = assertCan(actorIn, "workflows.manage");
  const name = String(input.name ?? "").trim().slice(0, 120);
  if (name.length < 2) throw new ValidationError({ name: "Give the workflow a name" });
  const trigger = String(input.trigger ?? "");
  if (!TRIGGER_KEYS.has(trigger)) throw new ValidationError({ trigger: "Choose a supported trigger" });

  const conditions = (Array.isArray(input.conditions) ? input.conditions : [])
    .filter((c) => c && typeof c.field === "string" && c.field.trim())
    .slice(0, 10)
    .map((c) => ({
      field: c.field.trim().slice(0, 60),
      op: c.op === "not_equals" || c.op === "contains" ? c.op : "equals",
      value: String(c.value ?? "").slice(0, 200),
    }));

  const actions = (Array.isArray(input.actions) ? input.actions : [])
    .filter((a) => a && ACTION_KEYS.has(a.type))
    .slice(0, 10)
    .map((a) => ({
      type: a.type,
      params: Object.fromEntries(Object.entries(a.params ?? {}).map(([k, v]) => [k.slice(0, 40), String(v ?? "").slice(0, 500)])),
    }));

  if (!actions.length) throw new ValidationError({ actions: "Add at least one valid workflow action" });
  const status = input.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const enabled = status === "PUBLISHED" && input.enabled === true;

  if (id) {
    const existing = await prisma.workflow.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Workflow");
    const row = await prisma.workflow.update({
      where: { id },
      data: {
        name,
        description: input.description?.trim().slice(0, 300) || null,
        trigger,
        conditions: conditions as unknown as Prisma.InputJsonValue,
        actions: actions as unknown as Prisma.InputJsonValue,
        enabled,
        status,
        version: existing.version + 1,
      },
    });
    await audit({ actor, action: "workflow.update", summary: `Updated workflow “${name}” (v${row.version})`, targetType: "workflow", targetId: id });
    return row;
  }

  const row = await prisma.workflow.create({
    data: {
      name,
      description: input.description?.trim().slice(0, 300) || null,
      trigger,
      conditions: conditions as unknown as Prisma.InputJsonValue,
      actions: actions as unknown as Prisma.InputJsonValue,
      enabled,
      status,
      createdById: actor.id,
    },
  });
  await audit({ actor, action: "workflow.create", summary: `Created workflow “${name}”`, targetType: "workflow", targetId: row.id });
  return row;
}

export async function toggleWorkflow(actorIn: Actor, id: string, enabled: boolean) {
  const actor = assertCan(actorIn, "workflows.manage");
  const wf = await prisma.workflow.findUnique({ where: { id } });
  if (!wf) throw new NotFoundError("Workflow");
  if (enabled && wf.status !== "PUBLISHED") throw new AppError("Publish the workflow before enabling it", 409);
  await prisma.workflow.update({ where: { id }, data: { enabled } });
  await audit({ actor, action: "workflow.toggle", summary: `${enabled ? "Enabled" : "Disabled"} workflow “${wf.name}”`, targetType: "workflow", targetId: id });
}

export async function deleteWorkflow(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "workflows.manage");
  const wf = await prisma.workflow.delete({ where: { id } });
  await audit({ actor, action: "workflow.delete", summary: `Deleted workflow “${wf.name}”`, targetType: "workflow", targetId: id });
}

function matchesConditions(conditions: WorkflowCondition[], ctx: Record<string, unknown>): boolean {
  for (const c of conditions) {
    const actual = String(ctx[c.field] ?? "").toLowerCase();
    const expected = c.value.toLowerCase();
    if (c.op === "equals" && actual !== expected) return false;
    if (c.op === "not_equals" && actual === expected) return false;
    if (c.op === "contains" && !actual.includes(expected)) return false;
  }
  return true;
}

/** Runs or simulates a workflow safely against a JSON context and records a WorkflowRun log. */
export async function simulateWorkflow(actorIn: Actor, id: string, context: Record<string, unknown>) {
  const actor = assertCan(actorIn, "workflows.manage");
  const wf = await prisma.workflow.findUnique({ where: { id } });
  if (!wf) throw new NotFoundError("Workflow");
  const conditions = (Array.isArray(wf.conditions) ? wf.conditions : []) as WorkflowCondition[];
  const actions = (Array.isArray(wf.actions) ? wf.actions : []) as WorkflowAction[];
  const matched = matchesConditions(conditions, context);
  const log: string[] = [
    `Trigger: ${wf.trigger}`,
    `Conditions (${conditions.length}): ${matched ? "MATCHED" : "NOT MATCHED"}`,
    ...(matched ? actions.map((a, i) => `Action ${i + 1} [SIMULATED]: ${a.type} ${JSON.stringify(a.params)}`) : ["No actions executed (conditions did not match)."]),
  ];
  const run = await prisma.workflowRun.create({
    data: {
      workflowId: wf.id,
      triggerEvent: wf.trigger,
      context: context as Prisma.InputJsonValue,
      status: "SIMULATED",
      log: log as unknown as Prisma.InputJsonValue,
    },
  });
  await audit({ actor, action: "workflow.simulate", summary: `Simulated workflow “${wf.name}”`, targetType: "workflow", targetId: wf.id });
  return run;
}
