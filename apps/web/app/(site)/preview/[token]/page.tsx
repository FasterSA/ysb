import { notFound } from "next/navigation";
import { content } from "@ysb/core";
import { Sections } from "@/components/sections";

export const metadata = { robots: { index: false, follow: false } };

/** Draft preview opened from the Admin Panel with a short-lived signed token. */
export default async function Preview({ params }: { params: Promise<{ token: string }> }) {
  const slug = content.verifyPreview(decodeURIComponent((await params).token));
  if (!slug) notFound();
  const page = await content.getPreviewPage(slug);
  if (!page) notFound();
  return (
    <>
      <div className="sticky top-16 z-30 bg-amber-100 py-2 text-center text-sm text-amber-900">Preview of unpublished changes to “{page.title}” — not visible to the public.</div>
      <Sections sections={page.sections} />
    </>
  );
}
