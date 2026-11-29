import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { ForbiddenError, ValidationError } from "../errors";
import { requireActor, type Actor } from "../rbac";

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
    headerLogoKey: "",
    mobileLogoKey: "",
    footerLogoKey: "",
    logoWidth: 36,
    logoHeight: 36,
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
  seo: { defaultTitle: "Youth Startup Bangladesh — Where Young Ideas Become Ventures", defaultDescription: "The national youth entrepreneurship platform of Bangladesh.", ogImageKey: "", allowIndexing: true, xHandle: "" },
  /** Brand theme. Defaults reproduce the shipped design exactly. */
  theme: { brandColor: "#006a4e", headingFont: "anek" },
  header: {
    ctaLabel: "Join YSB",
    ctaHref: "/register",
    ctaLabelBn: "YSB-তে যোগ দিন",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    showLogin: true,
    showSearch: true,
    showTagline: false,
    showSocial: false,
    sticky: true,
    style: "solid",
  },
  footer: {
    copyright: "© {year} Youth Startup Bangladesh. An independent nonprofit initiative.",
    note: "Bangladesh, all 64 districts",
    showSocial: true,
    showNewsletter: true,
    newsletterTitle: "Stay in the loop",
    newsletterDescription: "Monthly updates on founder stories, campus markets, events and awards.",
    style: "forest",
    col1Title: "Explore",
    col2Title: "Organisation",
    col3Title: "Policies",
  },
  cms: { requireApproval: true },
  registration: { open: true, allowMinors: true, investorDiscovery: true },
  privacy: { minorsPrivateByDefault: true, showMemberCounts: true },
  notifications: { emailEnabled: false, eventReminderHours: 24 },
  security: { requireAdmin2fa: true },
  site: { defaultLanguage: "en", banglaEnabled: true, maintenanceMode: false, maintenanceMessage: "We're doing scheduled maintenance. Please check back soon.", directMessaging: false },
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

/** Platform settings that need `settings.manage`. Everything else is a website setting (`settings.website`). */
export const PLATFORM_SETTING_KEYS: SettingKey[] = ["registration", "privacy", "notifications", "security", "cms"];
export const HEADING_FONTS = { anek: "Anek Bangla (default)", hind: "Hind Siliguri", inter: "Inter" } as const;

export function canEditSetting(actor: Actor, key: SettingKey) {
  if (actor.permissions.has("settings.manage")) return true;
  return !PLATFORM_SETTING_KEYS.includes(key) && actor.permissions.has("settings.website");
}

export async function updateSetting<K extends SettingKey>(actorIn: Actor, key: K, patch: Partial<Settings[K]>) {
  const actor = requireActor(actorIn);
  if (!(key in SETTING_DEFAULTS)) throw new Error("Unknown setting");
  if (!canEditSetting(actor, key)) throw new ForbiddenError();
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
  if (key === "theme") {
    if ("brandColor" in clean && !/^#[0-9a-f]{6}$/i.test(String(clean.brandColor))) throw new ValidationError({ brandColor: "Use a 6-digit hex colour, e.g. #006a4e" });
    if ("headingFont" in clean && !(String(clean.headingFont) in HEADING_FONTS)) throw new ValidationError({ headingFont: "Choose one of the listed fonts" });
    if (clean.brandColor) clean.brandColor = String(clean.brandColor).toLowerCase();
  }
  for (const [k, v] of Object.entries(clean)) {
    if (/Href$|Url$/.test(k) && v && !(String(v).startsWith("/") || /^https?:\/\//.test(String(v)))) throw new ValidationError({ [k]: "Use a path like /register or a full https:// address" });
  }
  const value = { ...current, ...clean } as Prisma.InputJsonValue;
  await prisma.websiteSetting.upsert({ where: { key }, create: { key, value, updatedById: actor.id }, update: { value, updatedById: actor.id } });
  await audit({ actor, action: "settings.update", summary: `Updated ${key} settings`, targetType: "setting", targetId: key, meta: clean as Prisma.InputJsonValue });
}
