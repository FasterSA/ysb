import type { MetadataRoute } from "next";
import { prisma } from "@ysb/db";
import { cms, settings } from "@ysb/core";
import { pagePath } from "@/components/cms-page";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Live, indexable public content only. Items marked "Hide from search engines" are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = await settings.getSetting("seo");
  if (!seo.allowIndexing) return [];
  await cms.publishDue();
  const live = { publishedAt: { not: null }, status: { not: "ARCHIVED" as const }, deletedAt: null, noIndex: false };
  const [pages, news, stories, events, courses, opps, policies, founders, startups, institutions] = await Promise.all([
    prisma.page.findMany({ where: live, select: { slug: true, updatedAt: true } }),
    prisma.newsArticle.findMany({ where: live, select: { slug: true, updatedAt: true } }),
    prisma.story.findMany({ where: live, select: { slug: true, updatedAt: true } }),
    prisma.event.findMany({ where: { status: "PUBLISHED", deletedAt: null }, select: { slug: true, updatedAt: true } }),
    prisma.course.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    prisma.opportunity.findMany({ where: { status: "PUBLISHED", deletedAt: null }, select: { slug: true, updatedAt: true } }),
    prisma.policy.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    prisma.profile.findMany({ where: { visibility: "PUBLIC", isMinor: false, showInDirectory: true, user: { status: "ACTIVE", founder: { isNot: null } } }, select: { slug: true, updatedAt: true }, take: 5000 }),
    prisma.business.findMany({ where: { isPublished: true, deletedAt: null, suspendedAt: null, owner: { profile: { isMinor: false } } }, select: { slug: true, updatedAt: true }, take: 5000 }),
    prisma.institution.findMany({ select: { slug: true, updatedAt: true }, take: 5000 }),
  ]);
  const entry = (path: string, lastModified?: Date, priority = 0.6): MetadataRoute.Sitemap[number] => ({ url: absoluteUrl(path), lastModified, priority });
  const listings = ["/founders", "/startups", "/mentors", "/campus", "/events", "/awards", "/learn", "/opportunities", "/stories", "/news", "/contact"];
  return [
    ...pages.map((p) => entry(pagePath(p.slug), p.updatedAt, p.slug === "home" ? 1 : 0.8)),
    ...listings.map((l) => entry(l, undefined, 0.7)),
    ...news.map((n) => entry(`/news/${n.slug}`, n.updatedAt)),
    ...stories.map((n) => entry(`/stories/${n.slug}`, n.updatedAt)),
    ...events.map((n) => entry(`/events/${n.slug}`, n.updatedAt)),
    ...courses.map((n) => entry(`/learn/${n.slug}`, n.updatedAt)),
    ...opps.map((n) => entry(`/opportunities/${n.slug}`, n.updatedAt)),
    ...policies.map((n) => entry(`/policies/${n.slug}`, n.updatedAt, 0.3)),
    ...founders.map((n) => entry(`/founders/${n.slug}`, n.updatedAt, 0.5)),
    ...startups.map((n) => entry(`/startups/${n.slug}`, n.updatedAt, 0.5)),
    ...institutions.map((n) => entry(`/campus/${n.slug}`, n.updatedAt, 0.4)),
  ];
}
