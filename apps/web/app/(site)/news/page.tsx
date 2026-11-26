import Link from "next/link";
import type { Metadata } from "next";
import { content } from "@ysb/core";
import { DirectoryEmpty } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { Chip, MoreLink } from "@/components/site";

export const metadata: Metadata = { title: "News & announcements", description: "Announcements from Youth Startup Bangladesh: programmes, awards, events and policy updates." };

export default async function News() {
  const items = await content.listNews({});
  return (
    <>
      <PageHeader eyebrow="News" title="News and announcements" body="Programme launches, award timelines, new campus clubs and policy updates from the YSB team." crumbs={[{ label: "News" }]}>
        <MoreLink href="/stories">Read founder stories</MoreLink>
      </PageHeader>
      <div className="container-page py-12 lg:py-16">
        {items.length ? (
          <ol className="mx-auto max-w-4xl border-t border-ink-200">
            {items.map((n) => (
              <li key={n.id} className="group relative grid gap-2 border-b border-ink-200 py-7 sm:grid-cols-[9rem_1fr] sm:gap-8">
                <div className="flex items-center gap-3 sm:block">
                  <time dateTime={n.publishedAt?.toISOString()} className="block text-small font-medium text-ink-700">
                    {n.publishedAt?.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}
                  </time>
                  <span className="text-meta text-ink-500 sm:mt-0.5 sm:block">{n.publishedAt?.getFullYear()}</span>
                </div>
                <div>
                  <Chip tone="mist">{n.category}</Chip>
                  <h2 className="title mt-3 group-hover:text-brand-800">
                    <Link href={`/news/${n.slug}`} className="after:absolute after:inset-0">
                      {n.title}
                    </Link>
                  </h2>
                  <p className="mt-2 max-w-2xl text-body text-ink-600">{n.excerpt}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <DirectoryEmpty title="No news yet" body="Announcements appear here once published." />
        )}
      </div>
    </>
  );
}
