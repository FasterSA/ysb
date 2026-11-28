import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@ysb/db";
import { content } from "@ysb/core";
import { ButtonLink, cn, fmtDate } from "@ysb/ui";
import { StoryCard } from "@/components/cards";
import { DirectoryEmpty } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Founder Stories", description: "Interviews, journeys and lessons from young founders across Bangladesh." };

export default async function Stories({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const sp = await searchParams;
  const [stories, cats] = await Promise.all([content.listStories({ category: sp.category }), prisma.story.findMany({ where: { publishedAt: { not: null }, status: { not: "ARCHIVED" }, deletedAt: null }, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } })]);
  const [lead, ...rest] = stories;
  const side = rest.slice(0, 2);
  const more = rest.slice(2);
  const leadCover = lead ? mediaUrl(lead.coverKey) : null;
  const pill = (on: boolean) => cn("inline-flex h-9 items-center rounded-full px-4 text-small font-medium transition-colors", on ? "bg-ink-900 text-white" : "bg-white text-ink-700 ring-1 ring-ink-200 ring-inset hover:ring-ink-400");
  return (
    <>
      <PageHeader eyebrow="Founder Stories" title="Honest accounts from people building things." body="Interviews, journeys, lessons from failure and campus innovation. Community submissions are edited and moderated before publishing." crumbs={[{ label: "Stories" }]}>
        <nav aria-label="Story categories" className="flex flex-wrap gap-2">
          <Link href="/stories" aria-current={!sp.category ? "page" : undefined} className={pill(!sp.category)}>
            All stories
          </Link>
          {cats.map((c) => (
            <Link key={c.category} href={`/stories?category=${encodeURIComponent(c.category)}`} aria-current={sp.category === c.category ? "page" : undefined} className={pill(sp.category === c.category)}>
              {c.category}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <section className="container-page py-12 lg:py-16">
        {lead ? (
          <>
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
              <article className="group relative lg:col-span-7">
                {leadCover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={leadCover} alt="" className="mb-6 aspect-[16/10] w-full rounded-[var(--radius-panel)] object-cover" />
                )}
                <div className={cn(!leadCover && "rounded-[var(--radius-panel)] bg-mist p-8 sm:p-10")}>
                  <p className="text-meta text-ink-500">
                    <span className="font-medium text-brand-700">{lead.category}</span>
                    <span className="mx-2 text-ink-300" aria-hidden>
                      /
                    </span>
                    <time dateTime={lead.publishedAt?.toISOString()}>{fmtDate(lead.publishedAt)}</time>
                  </p>
                  <h2 className="display-2 mt-4 max-w-[20ch] group-hover:text-brand-800">
                    <Link href={`/stories/${lead.slug}`} className="after:absolute after:inset-0">
                      {lead.title}
                    </Link>
                  </h2>
                  <p className="mt-5 max-w-[36rem] text-lead text-ink-600">{lead.excerpt}</p>
                  <p className="mt-8 text-small text-ink-500">By {lead.authorName}</p>
                </div>
              </article>
              {side.length > 0 && (
                <div className="space-y-8 lg:col-span-5">
                  {side.map((s) => (
                    <div key={s.id} className="border-t border-ink-200 pt-6 first:border-0 first:pt-0">
                      <StoryCard s={s} href={`/stories/${s.slug}`} size="md" />
                    </div>
                  ))}
                </div>
              )}
            </div>
            {more.length > 0 && (
              <div className="mt-16 grid gap-x-8 gap-y-12 border-t border-ink-200 pt-12 sm:grid-cols-2 lg:grid-cols-3">
                {more.map((s) => (
                  <StoryCard key={s.id} s={s} href={`/stories/${s.slug}`} />
                ))}
              </div>
            )}
          </>
        ) : (
          <DirectoryEmpty title={sp.category ? `No ${sp.category.toLowerCase()} stories yet` : "No stories yet"} body="Stories appear here once our editors publish them." clearHref={sp.category ? "/stories" : undefined} />
        )}
        <div className="on-dark mt-16 grid grid-cols-1 gap-6 rounded-[var(--radius-panel)] bg-forest p-8 text-white sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <h2 className="display-3">Have a story worth telling?</h2>
            <p className="mt-2 max-w-xl text-body text-white/75">Founders, club members and mentors can pitch a story. Our editors review every submission and work with you on the draft.</p>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <ButtonLink href="/contact?type=MEDIA" variant="light" size="lg">
              Pitch a story
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
