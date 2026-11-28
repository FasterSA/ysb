import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { StoryView } from "@/components/article-view";
import { seoMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = await content.getStory((await params).slug);
  return s ? seoMetadata({ ...s, description: s.excerpt, fallbackImageKey: s.coverKey, path: `/stories/${s.slug}`, type: "article" }) : {};
}

export default async function Story({ params }: { params: Promise<{ slug: string }> }) {
  const s = await content.getStory((await params).slug);
  if (!s) notFound();
  return <StoryView s={s} />;
}
