import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { content } from "@ysb/core";
import { Sections } from "./sections";
import { mediaUrl } from "@/lib/media";

export async function cmsMetadata(slug: string): Promise<Metadata> {
  const p = await content.getPublishedPage(slug);
  if (!p) return {};
  const og = mediaUrl(p.ogImageKey);
  return { title: p.seoTitle ?? p.title, description: p.seoDescription ?? undefined, openGraph: og ? { images: [og] } : undefined, ...(slug === "home" ? { title: { absolute: p.seoTitle ?? p.title } } : {}) };
}

export async function CmsPage({ slug, after }: { slug: string; after?: React.ReactNode }) {
  const page = await content.getPublishedPage(slug);
  if (!page) notFound();
  return (
    <>
      <Sections sections={page.sections} />
      {after}
    </>
  );
}
