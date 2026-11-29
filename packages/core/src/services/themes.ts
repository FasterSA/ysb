/**
 * Design System & Theme Builder service.
 * Supports light/dark modes, public vs member-dashboard scopes, presets, scheduling,
 * revision history with rollback, and restricted/sanitized custom CSS.
 */
import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { assertCan, requireActor, type Actor } from "../rbac";
import { slugify, uniqueSlug } from "../util";

export type ThemeScope = "public" | "dashboard";
export type ThemeMode = "light" | "dark";

export type ThemeTokens = {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  headingFont: "anek" | "hind" | "inter";
  bodyFont: "hind" | "inter";
  borderRadius: "sharp" | "default" | "rounded" | "pill";
  containerWidth: "narrow" | "default" | "wide";
  shadowStyle: "subtle" | "default" | "elevated";
  spacingScale: "compact" | "default" | "relaxed";
};

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  primaryColor: "#006a4e",
  secondaryColor: "#e2a321",
  accentColor: "#e4313f",
  backgroundColor: "#ffffff",
  surfaceColor: "#f2f6f4",
  textColor: "#101828",
  headingFont: "anek",
  bodyFont: "hind",
  borderRadius: "default",
  containerWidth: "default",
  shadowStyle: "default",
  spacingScale: "default",
};

export const THEME_PRESETS: Record<string, { name: string; description: string; mode: ThemeMode; tokens: ThemeTokens }> = {
  "ysb-default": {
    name: "YSB Flag Green (Light)",
    description: "The official YSB palette — flag green, winter mustard accent, warm paper & mist surfaces.",
    mode: "light",
    tokens: { ...DEFAULT_THEME_TOKENS },
  },
  "ysb-midnight": {
    name: "YSB Midnight (Dark)",
    description: "Deep forest-slate dark theme with crisp light typography and emerald highlights.",
    mode: "dark",
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      primaryColor: "#148766",
      backgroundColor: "#0b1220",
      surfaceColor: "#131e30",
      textColor: "#f1f5f9",
    },
  },
  "ysb-editorial": {
    name: "Warm Editorial",
    description: "High-readability editorial palette with refined slate and deep teal accents.",
    mode: "light",
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      primaryColor: "#0f5132",
      secondaryColor: "#c88a12",
      backgroundColor: "#fcfcfb",
      surfaceColor: "#f4f4f0",
      headingFont: "hind",
      borderRadius: "sharp",
    },
  },
  "ysb-modern": {
    name: "Modern SaaS",
    description: "Crisp Inter typography with rounded corners and wide layout container.",
    mode: "light",
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      primaryColor: "#047857",
      headingFont: "inter",
      bodyFont: "inter",
      borderRadius: "rounded",
      containerWidth: "wide",
      shadowStyle: "elevated",
    },
  },
};

const HEX_RE = /^#[0-9a-f]{6}$/i;
const HEADING_FONTS = new Set(["anek", "hind", "inter"]);
const BODY_FONTS = new Set(["hind", "inter"]);
const RADII = new Set(["sharp", "default", "rounded", "pill"]);
const WIDTHS = new Set(["narrow", "default", "wide"]);
const SHADOWS = new Set(["subtle", "default", "elevated"]);
const SPACINGS = new Set(["compact", "default", "relaxed"]);

export function cleanThemeTokens(raw: Record<string, unknown>, base: ThemeTokens = DEFAULT_THEME_TOKENS): ThemeTokens {
  const out: ThemeTokens = { ...base };
  const colorFields: (keyof ThemeTokens)[] = ["primaryColor", "secondaryColor", "accentColor", "backgroundColor", "surfaceColor", "textColor"];
  for (const k of colorFields) {
    if (k in raw && raw[k] !== undefined && raw[k] !== "") {
      const v = String(raw[k]).trim().toLowerCase();
      if (!HEX_RE.test(v)) throw new ValidationError({ [k]: "Use a 6-digit hex colour, e.g. #006a4e" });
      (out as Record<string, string>)[k] = v;
    }
  }
  if (raw.headingFont && HEADING_FONTS.has(String(raw.headingFont))) out.headingFont = raw.headingFont as ThemeTokens["headingFont"];
  if (raw.bodyFont && BODY_FONTS.has(String(raw.bodyFont))) out.bodyFont = raw.bodyFont as ThemeTokens["bodyFont"];
  if (raw.borderRadius && RADII.has(String(raw.borderRadius))) out.borderRadius = raw.borderRadius as ThemeTokens["borderRadius"];
  if (raw.containerWidth && WIDTHS.has(String(raw.containerWidth))) out.containerWidth = raw.containerWidth as ThemeTokens["containerWidth"];
  if (raw.shadowStyle && SHADOWS.has(String(raw.shadowStyle))) out.shadowStyle = raw.shadowStyle as ThemeTokens["shadowStyle"];
  if (raw.spacingScale && SPACINGS.has(String(raw.spacingScale))) out.spacingScale = raw.spacingScale as ThemeTokens["spacingScale"];
  return out;
}

/**
 * Validates and sanitizes restricted custom CSS.
 * Blocks @import, external url(), javascript:, expression(), behavior:, and HTML tags.
 */
export function sanitizeCustomCss(raw: string | null | undefined): string | null {
  const css = String(raw ?? "").trim();
  if (!css) return null;
  if (css.length > 15_000) throw new ValidationError({ customCss: "Custom CSS must be 15,000 characters or fewer" });
  const forbidden = [
    { re: /@import\b/i, msg: "@import rules are not allowed in custom CSS" },
    { re: /expression\s*\(/i, msg: "CSS expressions are not allowed" },
    { re: /javascript\s*:/i, msg: "javascript: URLs are not allowed" },
    { re: /behavior\s*:/i, msg: "behavior rules are not allowed" },
    { re: /<\s*\/?\s*style|<\s*\/?\s*script/i, msg: "HTML tags are not allowed in custom CSS" },
    { re: /url\s*\(\s*['"]?\s*(?:https?:|data:|\/\/)/i, msg: "External or data: URLs are not allowed in custom CSS" },
  ];
  for (const f of forbidden) {
    if (f.re.test(css)) throw new ValidationError({ customCss: f.msg });
  }
  return css;
}

/** Generates safe CSS variable overrides from a Theme record. */
export function themeToCss(theme: { mode: string; tokens: unknown; customCss?: string | null }): string {
  const t: ThemeTokens = { ...DEFAULT_THEME_TOKENS, ...((theme.tokens as Partial<ThemeTokens>) ?? {}) };
  const rules: string[] = [];

  if (HEX_RE.test(t.primaryColor) && t.primaryColor.toLowerCase() !== "#006a4e") {
    const c = t.primaryColor.toLowerCase();
    const mix = (pct: number, to: string) => `color-mix(in oklab, ${c} ${pct}%, ${to})`;
    rules.push(
      `--color-brand-50:${mix(7, "white")}`,
      `--color-brand-100:${mix(15, "white")}`,
      `--color-brand-200:${mix(30, "white")}`,
      `--color-brand-300:${mix(48, "white")}`,
      `--color-brand-400:${mix(70, "white")}`,
      `--color-brand-500:${mix(88, "white")}`,
      `--color-brand-600:${c}`,
      `--color-brand-700:${mix(84, "black")}`,
      `--color-brand-800:${mix(68, "black")}`,
      `--color-brand-900:${mix(54, "black")}`,
      `--color-brand-950:${mix(36, "black")}`,
      `--color-forest:${mix(34, "#05100c")}`,
      `--color-forest-800:${mix(44, "#05100c")}`,
    );
  }
  if (HEX_RE.test(t.secondaryColor) && t.secondaryColor.toLowerCase() !== "#e2a321") {
    rules.push(`--color-mustard-400:${t.secondaryColor.toLowerCase()}`);
  }
  if (HEX_RE.test(t.accentColor) && t.accentColor.toLowerCase() !== "#e4313f") {
    rules.push(`--color-signal:${t.accentColor.toLowerCase()}`, `--color-sun:${t.accentColor.toLowerCase()}`);
  }
  if (HEX_RE.test(t.backgroundColor) && t.backgroundColor.toLowerCase() !== "#ffffff") {
    rules.push(`--color-paper:${t.backgroundColor.toLowerCase()}`);
  }
  if (HEX_RE.test(t.surfaceColor) && t.surfaceColor.toLowerCase() !== "#f2f6f4") {
    rules.push(`--color-mist:${t.surfaceColor.toLowerCase()}`);
  }
  if (HEX_RE.test(t.textColor) && t.textColor.toLowerCase() !== "#101828") {
    rules.push(`--color-ink-900:${t.textColor.toLowerCase()}`);
  }

  if (t.headingFont === "hind") rules.push(`--font-display:"Hind Siliguri","Inter Variable",ui-sans-serif,system-ui,sans-serif`);
  if (t.headingFont === "inter") rules.push(`--font-display:"Inter Variable","Inter","Hind Siliguri",ui-sans-serif,system-ui,sans-serif`);
  if (t.bodyFont === "inter") rules.push(`--font-text:"Inter Variable","Inter","Hind Siliguri",ui-sans-serif,system-ui,sans-serif`);

  const radiusMap: Record<ThemeTokens["borderRadius"], [string, string, string]> = {
    sharp: ["2px", "4px", "8px"],
    default: ["8px", "12px", "20px"],
    rounded: ["12px", "18px", "28px"],
    pill: ["999px", "20px", "28px"],
  };
  if (t.borderRadius !== "default") {
    const [ctrl, card, panel] = radiusMap[t.borderRadius];
    rules.push(`--radius-control:${ctrl}`, `--radius-card:${card}`, `--radius-panel:${panel}`);
  }

  const widthMap: Record<ThemeTokens["containerWidth"], string> = { narrow: "1120px", default: "1280px", wide: "1440px" };
  let extra = "";
  if (t.containerWidth !== "default") {
    extra += `.container-page{max-width:${widthMap[t.containerWidth]}!important}`;
  }
  if (theme.mode === "dark") {
    extra += `body{background-color:${t.backgroundColor};color:${t.textColor}}`;
  }
  const rootCss = rules.length ? `:root{${rules.join(";")}}` : "";
  const custom = theme.customCss ? `\n${theme.customCss}` : "";
  return `${rootCss}${extra}${custom}`.trim();
}

let lastThemeScheduleCheck = 0;
export async function applyScheduledThemes(force = false) {
  const now = Date.now();
  if (!force && now - lastThemeScheduleCheck < 30_000) return 0;
  lastThemeScheduleCheck = now;
  const due = await prisma.theme.findMany({ where: { scheduledAt: { lte: new Date() } }, orderBy: { scheduledAt: "asc" } });
  for (const th of due) {
    await prisma.$transaction([
      prisma.theme.updateMany({ where: { scope: th.scope, isActive: true }, data: { isActive: false } }),
      prisma.theme.update({ where: { id: th.id }, data: { isActive: true, scheduledAt: null } }),
    ]);
    await audit({ action: "theme.scheduled_activate", summary: `Scheduled theme “${th.name}” (${th.scope}) activated`, targetType: "theme", targetId: th.id });
  }
  return due.length;
}

export async function getActiveTheme(scope: ThemeScope = "public") {
  await applyScheduledThemes();
  return prisma.theme.findFirst({ where: { scope, isActive: true } });
}

export async function listThemes(actor: Actor) {
  assertCan(actor, "settings.website");
  return prisma.theme.findMany({
    orderBy: [{ scope: "asc" }, { isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { revisions: true } } },
  });
}

export async function listThemeRevisions(actor: Actor, themeId: string) {
  assertCan(actor, "settings.website");
  return prisma.themeRevision.findMany({ where: { themeId }, orderBy: { createdAt: "desc" }, take: 20 });
}

export async function saveTheme(
  actorIn: Actor,
  id: string | null,
  input: { name?: string; description?: string; scope?: string; mode?: string; preset?: string; tokens?: Record<string, unknown>; customCss?: string },
) {
  const actor = assertCan(actorIn, "settings.website");
  const name = String(input.name ?? "").trim().slice(0, 100);
  if (name.length < 2) throw new ValidationError({ name: "Give the theme a name" });
  const scope: ThemeScope = input.scope === "dashboard" ? "dashboard" : "public";
  const preset = input.preset && THEME_PRESETS[input.preset] ? THEME_PRESETS[input.preset] : null;
  const mode: ThemeMode = input.mode === "dark" ? "dark" : input.mode === "light" ? "light" : preset?.mode ?? "light";
  const tokens = cleanThemeTokens(input.tokens ?? {}, preset?.tokens ?? DEFAULT_THEME_TOKENS);

  // Custom CSS requires settings.manage (restricted permission-controlled advanced area).
  let customCss: string | null | undefined = undefined;
  if (input.customCss !== undefined) {
    const cleaned = sanitizeCustomCss(input.customCss);
    if (cleaned && !actor.permissions.has("settings.manage")) {
      throw new ValidationError({ customCss: "Custom CSS requires Platform settings (settings.manage) permission" });
    }
    customCss = cleaned;
  }

  if (id) {
    const existing = await prisma.theme.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Theme");
    await prisma.themeRevision.create({
      data: {
        themeId: id,
        label: "Before update",
        snapshot: { name: existing.name, mode: existing.mode, tokens: existing.tokens, customCss: existing.customCss } as Prisma.InputJsonValue,
        createdById: actor.id,
      },
    });
    const updated = await prisma.theme.update({
      where: { id },
      data: {
        name,
        description: input.description?.trim().slice(0, 300) || null,
        mode,
        tokens: tokens as unknown as Prisma.InputJsonValue,
        ...(customCss !== undefined ? { customCss } : {}),
      },
    });
    await audit({ actor, action: "theme.update", summary: `Updated theme “${name}”`, targetType: "theme", targetId: id });
    return updated;
  }

  const slug = await uniqueSlug(slugify(name), (s) => prisma.theme.findUnique({ where: { slug: s } }).then(Boolean));
  const created = await prisma.theme.create({
    data: {
      slug,
      name,
      description: input.description?.trim().slice(0, 300) || preset?.description || null,
      scope,
      mode,
      tokens: tokens as unknown as Prisma.InputJsonValue,
      customCss: customCss ?? null,
      createdById: actor.id,
    },
  });
  await prisma.themeRevision.create({
    data: {
      themeId: created.id,
      label: "Created",
      snapshot: { name: created.name, mode: created.mode, tokens: created.tokens, customCss: created.customCss } as Prisma.InputJsonValue,
      createdById: actor.id,
    },
  });
  await audit({ actor, action: "theme.create", summary: `Created theme “${name}” (${scope})`, targetType: "theme", targetId: created.id });
  return created;
}

export async function duplicateTheme(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "settings.website");
  const src = await prisma.theme.findUnique({ where: { id } });
  if (!src) throw new NotFoundError("Theme");
  const slug = await uniqueSlug(`${src.slug}-copy`, (s) => prisma.theme.findUnique({ where: { slug: s } }).then(Boolean));
  const copy = await prisma.theme.create({
    data: {
      slug,
      name: `${src.name} (copy)`,
      description: src.description,
      scope: src.scope,
      mode: src.mode,
      tokens: src.tokens as Prisma.InputJsonValue,
      customCss: src.customCss,
      isActive: false,
      isDefault: false,
      createdById: actor.id,
    },
  });
  await audit({ actor, action: "theme.duplicate", summary: `Duplicated theme “${src.name}”`, targetType: "theme", targetId: copy.id });
  return copy;
}

export async function activateTheme(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "settings.website");
  const th = await prisma.theme.findUnique({ where: { id } });
  if (!th) throw new NotFoundError("Theme");
  await prisma.$transaction([
    prisma.theme.updateMany({ where: { scope: th.scope, isActive: true }, data: { isActive: false } }),
    prisma.theme.update({ where: { id }, data: { isActive: true, scheduledAt: null } }),
  ]);
  await audit({ actor, action: "theme.activate", summary: `Activated theme “${th.name}” (${th.scope})`, targetType: "theme", targetId: id });
}

export async function deactivateTheme(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "settings.website");
  const th = await prisma.theme.findUnique({ where: { id } });
  if (!th) throw new NotFoundError("Theme");
  await prisma.theme.update({ where: { id }, data: { isActive: false, scheduledAt: null } });
  await audit({ actor, action: "theme.deactivate", summary: `Deactivated theme “${th.name}” (reverted to default)`, targetType: "theme", targetId: id });
}

export async function scheduleTheme(actorIn: Actor, id: string, scheduledAt: Date | string | null) {
  const actor = assertCan(actorIn, "settings.website");
  const th = await prisma.theme.findUnique({ where: { id } });
  if (!th) throw new NotFoundError("Theme");
  if (!scheduledAt) {
    await prisma.theme.update({ where: { id }, data: { scheduledAt: null } });
    await audit({ actor, action: "theme.unschedule", summary: `Cancelled schedule for theme “${th.name}”`, targetType: "theme", targetId: id });
    return;
  }
  const at = new Date(scheduledAt);
  if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) {
    throw new ValidationError({ scheduledAt: "Choose a date and time at least a minute from now" });
  }
  await prisma.theme.update({ where: { id }, data: { scheduledAt: at } });
  await audit({ actor, action: "theme.schedule", summary: `Scheduled theme “${th.name}” for ${at.toISOString()}`, targetType: "theme", targetId: id });
}

export async function rollbackTheme(actorIn: Actor, revisionId: string) {
  const actor = assertCan(actorIn, "settings.website");
  const rev = await prisma.themeRevision.findUnique({ where: { id: revisionId } });
  if (!rev) throw new NotFoundError("Theme revision");
  const current = await prisma.theme.findUniqueOrThrow({ where: { id: rev.themeId } });
  const snap = rev.snapshot as { name: string; mode: string; tokens: Prisma.InputJsonValue; customCss?: string | null };
  await prisma.themeRevision.create({
    data: {
      themeId: current.id,
      label: "Before rollback",
      snapshot: { name: current.name, mode: current.mode, tokens: current.tokens, customCss: current.customCss } as Prisma.InputJsonValue,
      createdById: actor.id,
    },
  });
  await prisma.theme.update({
    where: { id: current.id },
    data: { name: snap.name, mode: snap.mode, tokens: snap.tokens, customCss: snap.customCss ?? null },
  });
  await audit({ actor, action: "theme.rollback", summary: `Rolled back theme “${current.name}” to revision ${rev.label}`, targetType: "theme", targetId: current.id });
}

export async function deleteTheme(actorIn: Actor, id: string) {
  const actor = requireActor(actorIn);
  assertCan(actor, "settings.website");
  const th = await prisma.theme.findUnique({ where: { id } });
  if (!th) throw new NotFoundError("Theme");
  if (th.isActive) throw new AppError("Deactivate this theme before deleting it", 409);
  if (th.isDefault) throw new AppError("Default themes cannot be deleted", 409);
  await prisma.theme.delete({ where: { id } });
  await audit({ actor, action: "theme.delete", summary: `Deleted theme “${th.name}”`, targetType: "theme", targetId: id });
}
