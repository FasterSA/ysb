import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { Markdown } from "@ysb/ui";
import { ArticleHeader, articleProse, readingMinutes } from "@/components/article";
import { MoreLink } from "@/components/site";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const n = await content.getNews((await params).slug);
  return n ? { title: n.title, description: n.excerpt } : {};
}
export default async function NewsItem({ params }: { params: Promise<{ slug: string }> }) {
  const n = await content.getNews((await params).slug);
  if (!n) notFound();
  const cover = mediaUrl(n.coverKey);
  return (
    <article className="pb-20">
      <ArticleHeader crumbs={[{ label: "News", href: "/news" }, { label: n.category }]} category={n.category} title={n.title} standfirst={n.excerpt} author={n.authorName} date={n.publishedAt} minutes={readingMinutes(n.body)} />
      <div className="container-page">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="mx-auto mt-10 w-full max-w-5xl rounded-[var(--radius-panel)] object-cover" />
        )}
        <div className="mx-auto max-w-[46rem] pt-12">
          <Markdown source={n.body} className={articleProse} />
          <div className="mt-14 border-t border-ink-200 pt-6">
            <MoreLink href="/news">All news and announcements</MoreLink>
          </div>
        </div>
      </div>
    </article>
  );
}
