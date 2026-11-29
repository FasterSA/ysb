import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { content } from "@ysb/core";
import { Sections } from "./sections";
import { seoMetadata } from "@/lib/seo";
import { getActor } from "@/lib/session";

export const SYSTEM_PAGE_PATHS: Record<string, string> = { home: "/", about: "/about", programs: "/programs", trust: "/trust", campus: "/campus" };
export const pagePath = (slug: string) => SYSTEM_PAGE_PATHS[slug] ?? `/p/${slug}`;

export async function cmsMetadata(slug: string): Promise<Metadata> {
  const p = await content.getPublishedPage(slug);
  if (!p) return {};
  return seoMetadata({ ...p, path: pagePath(slug), absoluteTitle: slug === "home" });
}

export async function CmsPage({ slug, after }: { slug: string; after?: React.ReactNode }) {
  const page = await content.getPublishedPage(slug);
  if (!page) notFound();
  if (page.visibility === "MEMBERS" || page.visibility === "PRIVATE") {
    const actor = await getActor();
    if (!actor) redirect(`/login?next=${encodeURIComponent(pagePath(slug))}`);
    if (page.visibility === "PRIVATE" && !actor.isStaff) notFound();
  }
  return (
    <>
      <Sections sections={page.sections} />
      {after}
    </>
  );
}
