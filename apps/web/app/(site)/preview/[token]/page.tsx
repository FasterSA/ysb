import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { Sections } from "@/components/sections";
import { NewsArticleView, StoryView } from "@/components/article-view";

export const metadata = { robots: { index: false, follow: false } };

/**
 * Preview of unpublished changes, opened from the Admin Panel with a short-lived signed token.
 * Pages use "slug"; articles use "news:slug" or "story:slug". Nothing here is visible without a valid token.
 */
export default async function Preview({ params }: { params: Promise<{ token: string }> }) {
  const subject = content.verifyPreview(decodeURIComponent((await params).token));
  if (!subject) notFound();
  const [kind, slug] = subject.includes(":") ? (subject.split(":", 2) as [string, string]) : ["page", subject];
  const banner = (title: string) => <div className="sticky top-[72px] z-30 bg-mustard-100 py-2 text-center text-small text-mustard-800">Preview of unpublished changes to “{title}”. Not visible to the public.</div>;
  if (kind === "news" || kind === "story") {
    const a = await content.getArticlePreview(kind, slug);
    if (!a) notFound();
    return (
      <>
        {banner(a.title)}
        {kind === "news" ? <NewsArticleView n={a} preview /> : <StoryView s={a} preview />}
      </>
    );
  }
  const page = await content.getPreviewPage(slug);
  if (!page) notFound();
  return (
    <>
      {banner(page.title)}
      <Sections sections={page.sections} />
    </>
  );
}
