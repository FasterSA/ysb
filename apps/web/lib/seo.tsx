import type { Metadata } from "next";
import { settings } from "@ysb/core";
import { mediaUrl } from "./media";

type SeoInput = {
  title: string;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageKey?: string | null;
  fallbackImageKey?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  path: string;
  type?: "website" | "article";
  publishedAt?: Date | null;
  absoluteTitle?: boolean;
};

/** Page-level metadata from CMS SEO fields, falling back to the website defaults in Settings → SEO. */
export async function seoMetadata(i: SeoInput): Promise<Metadata> {
  const s = await settings.getSetting("seo");
  const title = i.seoTitle || i.title;
  const description = i.seoDescription || i.description || s.defaultDescription;
  const image = mediaUrl(i.ogImageKey) ?? mediaUrl(i.fallbackImageKey) ?? mediaUrl(s.ogImageKey);
  const noindex = i.noIndex || !s.allowIndexing;
  return {
    title: i.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: i.canonicalUrl || i.path },
    robots: noindex ? { index: false, follow: !i.noIndex } : undefined,
    openGraph: {
      type: i.type ?? "website",
      title: i.ogTitle || title,
      description: i.ogDescription || description,
      url: i.path,
      ...(image ? { images: [{ url: image }] } : {}),
      ...(i.type === "article" && i.publishedAt ? { publishedTime: i.publishedAt.toISOString() } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: i.ogTitle || title, description: i.ogDescription || description, ...(s.xHandle ? { site: s.xHandle } : {}), ...(image ? { images: [image] } : {}) },
  };
}

/** Structured data block. Content is JSON-encoded with "<" escaped, so CMS text can't break out of the script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const absoluteUrl = (path: string) => new URL(path, process.env.APP_URL ?? "http://localhost:3000").toString();
