import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { assertCan, type Actor } from "../rbac";

/** Typed website/platform settings with safe defaults. Stored as JSON rows in WebsiteSetting. */
export const SETTING_DEFAULTS = {
  organisation: {
    name: "Youth Startup Bangladesh",
    shortName: "YSB",
    tagline: "Where Young Ideas Become Ventures.",
    description:
      "An independent nonprofit initiative connecting young people, founders, ideas, businesses and opportunities across all 64 districts.",
    websiteUrl: "",
    adminUrl: "",
    logoKey: "",
    faviconKey: "",
  },
  contact: {
    email: "hello@example.org",
    phone: "",
    address: "Dhaka — address to be published",
    responseTime: "Within 2 working days",
    safeguardingEmail: "safeguarding@example.org",
  },
  social: { facebook: "", linkedin: "", youtube: "", instagram: "", x: "" },
  seo: { defaultTitle: "Youth Startup Bangladesh — Where Young Ideas Become Ventures", defaultDescription: "The national youth entrepreneurship platform of Bangladesh.", ogImageKey: "" },
  registration: { open: true, allowMinors: true, investorDiscovery: true },
  privacy: { minorsPrivateByDefault: true, showMemberCounts: true },
  notifications: { emailEnabled: false, eventReminderHours: 24 },
  security: { requireAdmin2fa: true },
  site: { defaultLanguage: "en", maintenanceMode: false, maintenanceMessage: "We're doing scheduled maintenance. Please check back soon.", directMessaging: false },
};

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = typeof SETTING_DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await prisma.websiteSetting.findUnique({ where: { key } });
  return { ...SETTING_DEFAULTS[key], ...((row?.value as object) ?? {}) } as Settings[K];
}

export async function getAllSettings(): Promise<Settings> {
  const rows = await prisma.websiteSetting.findMany();
  const out = structuredClone(SETTING_DEFAULTS) as Record<string, object>;
  for (const r of rows) if (r.key in out) out[r.key] = { ...out[r.key], ...(r.value as object) };
  return out as Settings;
}

export async function updateSetting<K extends SettingKey>(actor: Actor, key: K, patch: Partial<Settings[K]>) {
  assertCan(actor, "settings.manage");
  if (!(key in SETTING_DEFAULTS)) throw new Error("Unknown setting");
  const current = await getSetting(key);
  // Only accept known fields with the same primitive type as the default.
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    const def = (SETTING_DEFAULTS[key] as Record<string, unknown>)[k];
    if (def === undefined) continue;
    if (typeof def === "boolean") clean[k] = v === true || v === "on" || v === "true";
    else if (typeof def === "number") clean[k] = Number(v);
    else clean[k] = String(v ?? "").slice(0, 2000);
  }
  const value = { ...current, ...clean } as Prisma.InputJsonValue;
  await prisma.websiteSetting.upsert({ where: { key }, create: { key, value, updatedById: actor.id }, update: { value, updatedById: actor.id } });
  await audit({ actor, action: "settings.update", summary: `Updated ${key} settings`, targetType: "setting", targetId: key, meta: clean as Prisma.InputJsonValue });
}
