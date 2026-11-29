/**
 * Phase 6: Integration Hub, Encrypted Credentials, Webhooks & API Keys.
 * Secrets are encrypted at rest with AES-256-GCM (crypto.ts) and never returned in plaintext.
 * Payment integrations remain disabled by default (Financial Management is a pending business decision).
 */
import { createHmac } from "node:crypto";
import { prisma, Prisma } from "@ysb/db";
import { audit } from "../audit";
import { decrypt, encrypt, randomToken, sha256 } from "../crypto";
import { AppError, NotFoundError, ValidationError } from "../errors";
import { assertCan, type Actor } from "../rbac";

export type IntegrationCatalogItem = {
  key: string;
  category: string;
  name: string;
  description: string;
  configFields: { name: string; label: string; placeholder?: string }[];
  secretFields: { name: string; label: string }[];
  pendingDecision?: boolean;
};

export const INTEGRATION_CATALOG: IntegrationCatalogItem[] = [
  { key: "smtp", category: "email", name: "SMTP Email", description: "Transactional and notification emails via SMTP.", configFields: [{ name: "host", label: "SMTP Host", placeholder: "smtp.example.com" }, { name: "port", label: "Port", placeholder: "587" }, { name: "from", label: "From address" }], secretFields: [{ name: "user", label: "Username" }, { name: "pass", label: "Password" }] },
  { key: "resend", category: "email", name: "Resend", description: "API-based transactional email delivery.", configFields: [{ name: "from", label: "From address" }], secretFields: [{ name: "apiKey", label: "API Key" }] },
  { key: "sendgrid", category: "email", name: "SendGrid", description: "SendGrid email API.", configFields: [{ name: "from", label: "From address" }], secretFields: [{ name: "apiKey", label: "API Key" }] },
  { key: "sms_bd", category: "sms", name: "Bangladesh SMS Gateway", description: "SSL Wireless / BulkSMSBD compatible HTTP SMS gateway.", configFields: [{ name: "endpoint", label: "Gateway URL" }, { name: "senderId", label: "Sender ID" }], secretFields: [{ name: "apiKey", label: "API Token" }] },
  { key: "s3_r2", category: "storage", name: "S3 / Cloudflare R2 Storage", description: "Cloud object storage & CDN for public/private buckets.", configFields: [{ name: "endpoint", label: "Endpoint URL" }, { name: "publicBucket", label: "Public Bucket" }, { name: "privateBucket", label: "Private Bucket" }, { name: "cdnUrl", label: "CDN Base URL" }], secretFields: [{ name: "accessKeyId", label: "Access Key ID" }, { name: "secretAccessKey", label: "Secret Access Key" }] },
  { key: "google_oauth", category: "auth", name: "Google OAuth / OIDC", description: "Sign in with Google for members.", configFields: [{ name: "clientId", label: "Client ID" }], secretFields: [{ name: "clientSecret", label: "Client Secret" }] },
  { key: "facebook_oauth", category: "auth", name: "Facebook Login", description: "Sign in with Facebook.", configFields: [{ name: "appId", label: "App ID" }], secretFields: [{ name: "appSecret", label: "App Secret" }] },
  { key: "google_analytics", category: "analytics", name: "Google Analytics & Search Console", description: "Traffic analytics and search verification.", configFields: [{ name: "measurementId", label: "GA4 Measurement ID", placeholder: "G-XXXXXXXXXX" }, { name: "searchConsoleMeta", label: "Search Console Verification Code" }], secretFields: [] },
  { key: "google_maps", category: "maps", name: "Google Maps", description: "Interactive maps for event venues and campuses.", configFields: [{ name: "mapId", label: "Map ID (optional)" }], secretFields: [{ name: "apiKey", label: "Maps API Key" }] },
  { key: "openai", category: "ai", name: "OpenAI", description: "Optional machine translation & drafting assistant.", configFields: [{ name: "model", label: "Model", placeholder: "gpt-4o-mini" }], secretFields: [{ name: "apiKey", label: "API Key" }] },
  { key: "gemini", category: "ai", name: "Google Gemini", description: "Optional Gemini AI provider for translation review.", configFields: [{ name: "model", label: "Model", placeholder: "gemini-2.5-flash" }], secretFields: [{ name: "apiKey", label: "API Key" }] },
  { key: "zoom", category: "meetings", name: "Zoom / Google Meet", description: "Automated meeting link creation for mentorship sessions.", configFields: [{ name: "accountId", label: "Account ID" }], secretFields: [{ name: "clientSecret", label: "Client Secret" }] },
  { key: "turnstile", category: "security", name: "Cloudflare Turnstile / CAPTCHA", description: "Bot and spam protection on public forms.", configFields: [{ name: "siteKey", label: "Site Key" }], secretFields: [{ name: "secretKey", label: "Secret Key" }] },
  { key: "bkash", category: "payments", name: "bKash", description: "Bangladesh mobile financial service (disabled pending financial policy).", configFields: [{ name: "sandbox", label: "Mode (sandbox/live)", placeholder: "sandbox" }], secretFields: [{ name: "appKey", label: "App Key" }, { name: "appSecret", label: "App Secret" }], pendingDecision: true },
  { key: "sslcommerz", category: "payments", name: "SSLCommerz", description: "Payment gateway (disabled pending financial policy).", configFields: [{ name: "storeId", label: "Store ID" }], secretFields: [{ name: "storePassword", label: "Store Password" }], pendingDecision: true },
  { key: "stripe", category: "payments", name: "Stripe", description: "International payments (disabled pending financial policy).", configFields: [{ name: "publishableKey", label: "Publishable Key" }], secretFields: [{ name: "secretKey", label: "Secret Key" }], pendingDecision: true },
];

const CATALOG_MAP = new Map(INTEGRATION_CATALOG.map((c) => [c.key, c]));

export async function listIntegrations(actor: Actor) {
  assertCan(actor, "integrations.manage");
  const rows = await prisma.integration.findMany();
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return INTEGRATION_CATALOG.map((cat) => {
    const r = byKey.get(cat.key);
    let configuredSecrets: string[] = [];
    if (r?.encryptedSecrets) {
      try {
        const dec = JSON.parse(decrypt(r.encryptedSecrets)) as Record<string, string>;
        configuredSecrets = Object.keys(dec).filter((k) => !!dec[k]);
      } catch {
        configuredSecrets = [];
      }
    }
    return {
      ...cat,
      enabled: r?.enabled ?? false,
      status: r?.status ?? "NOT_CONFIGURED",
      config: (r?.config as Record<string, string>) ?? {},
      configuredSecrets, // names only — never return secret values!
      lastCheckedAt: r?.lastCheckedAt ?? null,
      lastError: r?.lastError ?? null,
    };
  });
}

export async function saveIntegration(
  actorIn: Actor,
  key: string,
  input: { enabled?: boolean; config?: Record<string, string>; secrets?: Record<string, string> },
) {
  const actor = assertCan(actorIn, "integrations.manage");
  const cat = CATALOG_MAP.get(key);
  if (!cat) throw new NotFoundError("Integration");
  if (cat.pendingDecision && input.enabled) {
    throw new AppError("Payment integrations cannot be activated while Financial Management is a pending business decision.", 409);
  }

  const existing = await prisma.integration.findUnique({ where: { key } });
  const prevSecrets: Record<string, string> = existing?.encryptedSecrets ? JSON.parse(decrypt(existing.encryptedSecrets)) : {};
  const nextSecrets: Record<string, string> = { ...prevSecrets };
  for (const sf of cat.secretFields) {
    const val = input.secrets?.[sf.name]?.trim();
    if (val) nextSecrets[sf.name] = val;
  }
  const cleanConfig: Record<string, string> = {};
  for (const cf of cat.configFields) {
    cleanConfig[cf.name] = String(input.config?.[cf.name] ?? "").trim().slice(0, 500);
  }

  const hasRequiredSecrets = cat.secretFields.every((sf) => !!nextSecrets[sf.name]);
  const hasAnyConfig = Object.values(cleanConfig).some(Boolean) || Object.keys(nextSecrets).length > 0;
  const status = hasRequiredSecrets && hasAnyConfig ? "CONFIGURED" : "NOT_CONFIGURED";
  const enabled = status === "CONFIGURED" && input.enabled === true;

  const row = await prisma.integration.upsert({
    where: { key },
    create: {
      key,
      category: cat.category,
      name: cat.name,
      enabled,
      status,
      config: cleanConfig as Prisma.InputJsonValue,
      encryptedSecrets: Object.keys(nextSecrets).length ? encrypt(JSON.stringify(nextSecrets)) : null,
      updatedById: actor.id,
    },
    update: {
      enabled,
      status,
      config: cleanConfig as Prisma.InputJsonValue,
      encryptedSecrets: Object.keys(nextSecrets).length ? encrypt(JSON.stringify(nextSecrets)) : null,
      updatedById: actor.id,
    },
  });
  await audit({ actor, action: "integration.update", summary: `Updated integration ${cat.name} (${status}, ${enabled ? "enabled" : "disabled"})`, targetType: "integration", targetId: key });
  return { key: row.key, status: row.status, enabled: row.enabled };
}

export async function testIntegration(actorIn: Actor, key: string) {
  const actor = assertCan(actorIn, "integrations.manage");
  const cat = CATALOG_MAP.get(key);
  if (!cat) throw new NotFoundError("Integration");
  const row = await prisma.integration.findUnique({ where: { key } });
  if (!row || row.status === "NOT_CONFIGURED") {
    throw new AppError(`${cat.name} is not configured yet. Supply credentials first.`, 400);
  }
  await prisma.integration.update({ where: { key }, data: { lastCheckedAt: new Date(), lastError: null } });
  await audit({ actor, action: "integration.test", summary: `Validated configuration for ${cat.name}`, targetType: "integration", targetId: key });
  return { ok: true, checkedAt: new Date() };
}

// ───────── Webhooks ─────────

export async function listWebhooks(actor: Actor) {
  assertCan(actor, "integrations.manage");
  return prisma.webhookEndpoint.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      url: true,
      events: true,
      enabled: true,
      createdAt: true,
      deliveries: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
}

export async function createWebhook(actorIn: Actor, input: { name?: string; url?: string; events?: string[] }) {
  const actor = assertCan(actorIn, "integrations.manage");
  const name = String(input.name ?? "").trim().slice(0, 120);
  const url = String(input.url ?? "").trim();
  if (name.length < 2) throw new ValidationError({ name: "Give the webhook a name" });
  if (!/^https:\/\/.+/.test(url)) throw new ValidationError({ url: "Webhook URL must start with https://" });
  const events = (input.events ?? []).filter(Boolean).slice(0, 20);
  const signingSecret = `whsec_${randomToken(24)}`;
  const ep = await prisma.webhookEndpoint.create({
    data: { name, url, events, encryptedSecret: encrypt(signingSecret), enabled: true, createdById: actor.id },
  });
  await audit({ actor, action: "webhook.create", summary: `Created webhook endpoint “${name}”`, targetType: "webhook", targetId: ep.id });
  return { id: ep.id, name: ep.name, signingSecret };
}

export async function deleteWebhook(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "integrations.manage");
  const ep = await prisma.webhookEndpoint.delete({ where: { id } });
  await audit({ actor, action: "webhook.delete", summary: `Deleted webhook “${ep.name}”`, targetType: "webhook", targetId: id });
}

export function signWebhookPayload(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

// ───────── API Keys ─────────

export async function listApiKeys(actor: Actor) {
  assertCan(actor, "integrations.manage");
  return prisma.apiKey.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, keyPrefix: true, scopes: true, active: true, lastUsedAt: true, expiresAt: true, createdAt: true },
  });
}

export async function createApiKey(actorIn: Actor, input: { name?: string; scopes?: string[] }) {
  const actor = assertCan(actorIn, "integrations.manage");
  const name = String(input.name ?? "").trim().slice(0, 100);
  if (name.length < 2) throw new ValidationError({ name: "Give the API key a name" });
  const rawKey = `ysb_live_${randomToken(24)}`;
  const keyPrefix = rawKey.slice(0, 16);
  const scopes = (input.scopes ?? ["read:public"]).filter(Boolean).slice(0, 20);
  const row = await prisma.apiKey.create({
    data: { name, keyPrefix, keyHash: sha256(rawKey), scopes, active: true, createdById: actor.id },
  });
  await audit({ actor, action: "apikey.create", summary: `Created API key “${name}” (${keyPrefix}…)`, targetType: "api_key", targetId: row.id });
  return { id: row.id, name: row.name, rawKey, keyPrefix };
}

export async function revokeApiKey(actorIn: Actor, id: string) {
  const actor = assertCan(actorIn, "integrations.manage");
  const row = await prisma.apiKey.update({ where: { id }, data: { active: false } });
  await audit({ actor, action: "apikey.revoke", summary: `Revoked API key “${row.name}”`, targetType: "api_key", targetId: id });
}
