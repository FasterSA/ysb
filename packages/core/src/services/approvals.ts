/**
 * Configurable Content & Module Approval Rules.
 * Controls whether each content type allows direct publishing or requires 1-stage / multi-stage review.
 */
import { prisma } from "@ysb/db";
import { audit } from "../audit";
import { assertCan, type Actor } from "../rbac";

export const APPROVAL_ENTITIES = [
  { key: "page", label: "Website pages", description: "Public CMS pages and homepage sections" },
  { key: "news", label: "News articles", description: "Official YSB news and press releases" },
  { key: "story", label: "Founder stories", description: "Editorial interviews and founder features" },
  { key: "partner", label: "Partners", description: "Ecosystem and strategic partner listings" },
  { key: "testimonial", label: "Testimonials", description: "Member quotes (also requires recorded consent)" },
  { key: "event", label: "Events", description: "Public event publication" },
  { key: "business", label: "Startup verification", description: "Business directory verification decisions" },
  { key: "campus", label: "Campus applications", description: "New institution & club approvals" },
  { key: "award", label: "Award nominations", description: "Eligibility & finalist verification" },
] as const;

export async function listApprovalRules(actor: Actor) {
  assertCan(actor, "settings.manage");
  const rows = await prisma.approvalRule.findMany();
  const byKey = new Map(rows.map((r) => [r.entityType, r]));
  return APPROVAL_ENTITIES.map((e) => {
    const r = byKey.get(e.key);
    return {
      ...e,
      requireApproval: r?.requireApproval ?? true,
      stages: r?.stages ?? 1,
      reviewerRoleKeys: r?.reviewerRoleKeys ?? ["reviewer", "content_manager", "website_admin", "super_admin"],
      directPublishRoleKeys: r?.directPublishRoleKeys ?? ["content_manager", "website_admin", "super_admin"],
      updatedAt: r?.updatedAt ?? null,
    };
  });
}

export async function getApprovalRule(entityType: string) {
  return prisma.approvalRule.findUnique({ where: { entityType } });
}

export async function saveApprovalRule(
  actorIn: Actor,
  entityType: string,
  input: { requireApproval?: boolean; stages?: number; reviewerRoleKeys?: string[]; directPublishRoleKeys?: string[] },
) {
  const actor = assertCan(actorIn, "settings.manage");
  const valid = APPROVAL_ENTITIES.some((e) => e.key === entityType);
  if (!valid) throw new Error("Unknown approval entity type");
  const stages = Math.max(1, Math.min(3, Number(input.stages) || 1));
  const requireApproval = input.requireApproval !== false;
  const reviewerRoleKeys = (input.reviewerRoleKeys ?? ["reviewer", "content_manager", "website_admin", "super_admin"]).slice(0, 20);
  const directPublishRoleKeys = (input.directPublishRoleKeys ?? ["content_manager", "website_admin", "super_admin"]).slice(0, 20);

  const row = await prisma.approvalRule.upsert({
    where: { entityType },
    create: { entityType, requireApproval, stages, reviewerRoleKeys, directPublishRoleKeys, updatedById: actor.id },
    update: { requireApproval, stages, reviewerRoleKeys, directPublishRoleKeys, updatedById: actor.id },
  });
  await audit({
    actor,
    action: "approvals.rule_update",
    summary: `Updated approval rule for ${entityType}: ${requireApproval ? `${stages}-stage review` : "direct publish"}`,
    targetType: "approval_rule",
    targetId: entityType,
  });
  return row;
}
