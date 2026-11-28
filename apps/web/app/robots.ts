import type { MetadataRoute } from "next";
import { settings } from "@ysb/core";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = await settings.getSetting("seo");
  if (!seo.allowIndexing) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/preview", "/api", "/onboarding", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/guardian-consent", "/certificates"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
