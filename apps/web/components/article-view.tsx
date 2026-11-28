import { content, settings } from "@ysb/core";
import { ButtonLink, Markdown } from "@ysb/ui";
import { StoryCard } from "./cards";
import { ArticleHeader, articleProse, readingMinutes } from "./article";
import { MoreLink } from "./site";
import { mediaUrl } from "@/lib/media";
import { JsonLd, absoluteUrl } from "@/lib/seo";

type ArticleData = { id: string; slug: string; title: string; excerpt: string; body: string; category: string; authorName: string; coverKey: string | null; publishedAt: Date | null; updatedAt: Date };

async function articleJsonLd(kind: "news" | "story", a: ArticleData) {
  const org = await settings.getSetting("organisation");
  const cover = mediaUrl(a.coverKey);
  return {
    "@context": "https://schema.org",
    "@type": kind === "news" ? "NewsArticle" : "Article",
    headline: a.title,
    description: a.excerpt,
    ...(cover ? { image: [cover] } : {}),
    ...(a.publishedAt ? { datePublished: a.publishedAt.toISOString() } : {}),
    dateModified: a.updatedAt.toISOString(),
    author: { "@type": "Person", name: a.authorName },
    publisher: { "@type": "Organization", name: org.name, ...(mediaUrl(org.logoKey) ? { logo: { "@type": "ImageObject", url: mediaUrl(org.logoKey) } } : {}) },
    mainEntityOfPage: absoluteUrl(`/${kind === "news" ? "news" : "stories"}/${a.slug}`),
  };
}

/** News article body, shared by the public route and the editor preview. */
export async function NewsArticleView({ n, preview }: { n: ArticleData; preview?: boolean }) {
  const cover = mediaUrl(n.coverKey);
  return (
    <article className="pb-20">
      {!preview && <JsonLd data={await articleJsonLd("news", n)} />}
      <ArticleHeader crumbs={[{ label: "News", href: "/news" }, { label: n.category }]} category={n.category} title={n.title} standfirst={n.excerpt} author={n.authorName} date={n.publishedAt ?? new Date()} minutes={readingMinutes(n.body)} />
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

/** Founder story body with related stories, shared by the public route and the editor preview. */
export async function StoryView({ s, preview }: { s: ArticleData; preview?: boolean }) {
  const more = preview ? [] : (await content.listStories({ take: 4 })).filter((x) => x.id !== s.id).slice(0, 3);
  const cover = mediaUrl(s.coverKey);
  return (
    <>
      <article className="pb-16">
        {!preview && <JsonLd data={await articleJsonLd("story", s)} />}
        <ArticleHeader crumbs={[{ label: "Stories", href: "/stories" }, { label: s.category }]} category={s.category} title={s.title} standfirst={s.excerpt} author={s.authorName} date={s.publishedAt ?? new Date()} minutes={readingMinutes(s.body)} />
        <div className="container-page">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="mx-auto mt-10 aspect-[16/9] w-full max-w-5xl rounded-[var(--radius-panel)] object-cover" />
          )}
          <div className="mx-auto max-w-[46rem] pt-12">
            <Markdown source={s.body} className={articleProse} />
          </div>
        </div>
      </article>
      {more.length > 0 && (
        <section className="border-t border-ink-200 bg-mist py-16" aria-labelledby="more-stories">
          <div className="container-page">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="more-stories" className="display-3">
                More stories
              </h2>
              <MoreLink href="/stories">All stories</MoreLink>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-3">
              {more.map((m) => (
                <StoryCard key={m.id} s={m} href={`/stories/${m.slug}`} />
              ))}
            </div>
            <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-ink-200 pt-8">
              <p className="text-body text-ink-700">Building something worth writing about?</p>
              <ButtonLink href="/contact?type=MEDIA" variant="outline">
                Pitch a story
              </ButtonLink>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
