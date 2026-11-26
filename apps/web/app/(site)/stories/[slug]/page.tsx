import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { ButtonLink, Markdown } from "@ysb/ui";
import { StoryCard } from "@/components/cards";
import { ArticleHeader, articleProse, readingMinutes } from "@/components/article";
import { MoreLink } from "@/components/site";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = await content.getStory((await params).slug);
  return s ? { title: s.title, description: s.excerpt, openGraph: { type: "article", images: s.coverKey ? [mediaUrl(s.coverKey)!] : undefined } } : {};
}

export default async function Story({ params }: { params: Promise<{ slug: string }> }) {
  const s = await content.getStory((await params).slug);
  if (!s) notFound();
  const more = (await content.listStories({ take: 4 })).filter((x) => x.id !== s.id).slice(0, 3);
  const cover = mediaUrl(s.coverKey);
  return (
    <>
      <article className="pb-16">
        <ArticleHeader crumbs={[{ label: "Stories", href: "/stories" }, { label: s.category }]} category={s.category} title={s.title} standfirst={s.excerpt} author={s.authorName} date={s.publishedAt} minutes={readingMinutes(s.body)} />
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
            <div className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-3">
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
