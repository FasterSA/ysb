/**
 * Dynamic Multilingual & Translation Management service.
 * Supports arbitrary languages (LTR/RTL), translation status workflows (DRAFT, IN_PROGRESS, REVIEW, COMPLETED),
 * completeness tracking, and automatic fallback to the default language.
 */
import { prisma } from "@ysb/db";
import { audit } from "../audit";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { assertCan, type Actor } from "../rbac";

export const TRANSLATION_NAMESPACES = ["ui", "page", "nav", "seo", "notification"] as const;
export const TRANSLATION_STATUSES = ["DRAFT", "IN_PROGRESS", "REVIEW", "COMPLETED"] as const;

export async function listLanguages(onlyEnabled = false) {
  return prisma.language.findMany({
    where: onlyEnabled ? { enabled: true } : undefined,
    orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }, { code: "asc" }],
  });
}

export async function saveLanguage(
  actorIn: Actor,
  input: { code?: string; name?: string; nativeName?: string; direction?: string; enabled?: boolean; isDefault?: boolean },
) {
  const actor = assertCan(actorIn, "settings.website");
  const code = String(input.code ?? "").trim().toLowerCase();
  if (!/^[a-z]{2,5}(-[a-z]{2,4})?$/.test(code)) throw new ValidationError({ code: "Use an ISO language code like en, bn, ar, hi, fr" });
  const name = String(input.name ?? "").trim().slice(0, 60);
  const nativeName = String(input.nativeName ?? name).trim().slice(0, 60);
  if (name.length < 2) throw new ValidationError({ name: "Enter a language name" });
  const direction = input.direction === "rtl" ? "rtl" : "ltr";
  const enabled = input.isDefault ? true : input.enabled !== false;

  if (input.isDefault) {
    await prisma.language.updateMany({ where: { isDefault: true, code: { not: code } }, data: { isDefault: false } });
  }
  const lang = await prisma.language.upsert({
    where: { code },
    create: { code, name, nativeName, direction, enabled, isDefault: !!input.isDefault, sortOrder: await prisma.language.count() },
    update: { name, nativeName, direction, enabled, ...(input.isDefault ? { isDefault: true } : {}) },
  });
  await audit({ actor, action: "i18n.language_save", summary: `Saved language ${name} (${code})`, targetType: "language", targetId: code });
  return lang;
}

export async function setDefaultLanguage(actorIn: Actor, code: string) {
  const actor = assertCan(actorIn, "settings.website");
  const lang = await prisma.language.findUnique({ where: { code } });
  if (!lang) throw new NotFoundError("Language");
  await prisma.$transaction([
    prisma.language.updateMany({ where: { isDefault: true }, data: { isDefault: false } }),
    prisma.language.update({ where: { code }, data: { isDefault: true, enabled: true } }),
  ]);
  await audit({ actor, action: "i18n.default_language", summary: `Set default language to ${lang.name} (${code})`, targetType: "language", targetId: code });
}

export async function toggleLanguage(actorIn: Actor, code: string, enabled: boolean) {
  const actor = assertCan(actorIn, "settings.website");
  const lang = await prisma.language.findUnique({ where: { code } });
  if (!lang) throw new NotFoundError("Language");
  if (lang.isDefault && !enabled) throw new AppError("The default language cannot be disabled", 409);
  await prisma.language.update({ where: { code }, data: { enabled } });
  await audit({ actor, action: "i18n.language_toggle", summary: `${enabled ? "Enabled" : "Disabled"} language ${lang.name}`, targetType: "language", targetId: code });
}

export async function deleteLanguage(actorIn: Actor, code: string) {
  const actor = assertCan(actorIn, "settings.website");
  const lang = await prisma.language.findUnique({ where: { code } });
  if (!lang) throw new NotFoundError("Language");
  if (lang.isDefault) throw new AppError("The default language cannot be deleted", 409);
  await prisma.language.delete({ where: { code } });
  await audit({ actor, action: "i18n.language_delete", summary: `Deleted language ${lang.name} (${code})`, targetType: "language", targetId: code });
}

export async function listTranslations(actor: Actor, f: { languageCode?: string; namespace?: string; status?: string; q?: string } = {}) {
  assertCan(actor, "content.view");
  return prisma.translation.findMany({
    where: {
      ...(f.languageCode ? { languageCode: f.languageCode } : {}),
      ...(f.namespace ? { namespace: f.namespace } : {}),
      ...(f.status ? { status: f.status } : {}),
      ...(f.q ? { OR: [{ field: { contains: f.q, mode: "insensitive" } }, { value: { contains: f.q, mode: "insensitive" } }, { entityId: { contains: f.q, mode: "insensitive" } }] } : {}),
    },
    orderBy: [{ namespace: "asc" }, { entityId: "asc" }, { field: "asc" }],
    take: 300,
  });
}

export async function saveTranslation(
  actorIn: Actor,
  input: { languageCode?: string; namespace?: string; entityId?: string; field?: string; value?: string; status?: string; isMachine?: boolean },
) {
  const actor = assertCan(actorIn, "content.edit");
  const languageCode = String(input.languageCode ?? "").trim().toLowerCase();
  const namespace = TRANSLATION_NAMESPACES.includes(input.namespace as (typeof TRANSLATION_NAMESPACES)[number]) ? String(input.namespace) : "ui";
  const entityId = String(input.entityId ?? "global").trim().slice(0, 80) || "global";
  const field = String(input.field ?? "").trim().slice(0, 120);
  const value = String(input.value ?? "").slice(0, 20000);
  const status = TRANSLATION_STATUSES.includes(input.status as (typeof TRANSLATION_STATUSES)[number]) ? String(input.status) : "COMPLETED";
  if (!languageCode || !(await prisma.language.findUnique({ where: { code: languageCode } }))) throw new ValidationError({ languageCode: "Select a valid language" });
  if (!field) throw new ValidationError({ field: "Translation key/field is required" });
  if (!value.trim()) throw new ValidationError({ value: "Translation value is required" });

  const row = await prisma.translation.upsert({
    where: { languageCode_namespace_entityId_field: { languageCode, namespace, entityId, field } },
    create: { languageCode, namespace, entityId, field, value, status, isMachine: !!input.isMachine, updatedById: actor.id },
    update: { value, status, isMachine: !!input.isMachine, updatedById: actor.id },
  });
  await audit({ actor, action: "i18n.translation_save", summary: `Saved ${languageCode} translation ${namespace}:${entityId}.${field}`, targetType: "translation", targetId: row.id });
  return row;
}

export async function deleteTranslation(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "content.edit");
  const row = await prisma.translation.delete({ where: { id } });
  await audit({ actor, action: "i18n.translation_delete", summary: `Deleted translation ${row.languageCode}:${row.field}`, targetType: "translation", targetId: id });
}

/** Public read with automatic fallback to the default language. Only COMPLETED translations are served publicly. */
export async function getTranslationsMap(languageCode: string, namespace: string, entityId = "global"): Promise<Record<string, string>> {
  const def = await prisma.language.findFirst({ where: { isDefault: true }, select: { code: true } });
  const codes = [...new Set([def?.code ?? "en", languageCode])];
  const rows = await prisma.translation.findMany({
    where: { languageCode: { in: codes }, namespace, entityId, status: "COMPLETED" },
  });
  const out: Record<string, string> = {};
  for (const r of rows) if (r.languageCode === (def?.code ?? "en")) out[r.field] = r.value;
  for (const r of rows) if (r.languageCode === languageCode) out[r.field] = r.value;
  return out;
}

export async function translationProgress(actor: Actor) {
  assertCan(actor, "content.view");
  const [languages, counts] = await Promise.all([
    listLanguages(false),
    prisma.translation.groupBy({ by: ["languageCode", "status"], _count: { _all: true } }),
  ]);
  const totalUniqueKeys = await prisma.translation.groupBy({ by: ["namespace", "entityId", "field"] }).then((r) => r.length);
  return languages.map((lang) => {
    const byStatus = Object.fromEntries(counts.filter((c) => c.languageCode === lang.code).map((c) => [c.status, c._count._all]));
    const completed = byStatus.COMPLETED ?? 0;
    const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
    const pct = totalUniqueKeys > 0 ? Math.min(100, Math.round((completed / totalUniqueKeys) * 100)) : 0;
    return { ...lang, total, completed, review: byStatus.REVIEW ?? 0, draft: (byStatus.DRAFT ?? 0) + (byStatus.IN_PROGRESS ?? 0), pct };
  });
}
