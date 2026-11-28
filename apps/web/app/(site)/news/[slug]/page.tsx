import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { NewsArticleView } from "@/components/article-view";
import { seoMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const n = await content.getNews((await params).slug);
  return n ? seoMetadata({ ...n, description: n.excerpt, fallbackImageKey: n.coverKey, path: `/news/${n.slug}`, type: "article" }) : {};
}
export default async function NewsItem({ params }: { params: Promise<{ slug: string }> }) {
  const n = await content.getNews((await params).slug);
  if (!n) notFound();
  return <NewsArticleView n={n} />;
}
