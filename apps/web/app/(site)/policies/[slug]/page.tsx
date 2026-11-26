import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { content } from "@ysb/core";
import { Markdown, cn, fmtDate } from "@ysb/ui";
import { PageHeader } from "@/components/page-header";
import { Chip } from "@/components/site";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await content.getPolicy((await params).slug);
  return p ? { title: p.title, description: p.summary ?? undefined } : {};
}
export default async function Policy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [p, all] = await Promise.all([content.getPolicy(slug), content.listPolicies()]);
  if (!p) notFound();
  const draft = /draft|consultation/i.test(p.version);
  return (
    <>
      <PageHeader eyebrow="Policies" title={p.title} body={p.summary ?? undefined} crumbs={[{ label: "Policies" }, { label: p.title }]}>
        <div className="flex flex-wrap items-center gap-3 text-small text-ink-600">
          <Chip tone={draft ? "mustard" : "line"}>Version {p.version}</Chip>
          {p.effectiveAt && <span>Effective {fmtDate(p.effectiveAt, { day: "numeric", month: "long", year: "numeric" })}</span>}
        </div>
      </PageHeader>
      <div className="container-page grid grid-cols-1 gap-10 py-12 lg:grid-cols-12 lg:gap-12">
        <nav aria-label="Policies" className="lg:col-span-3">
          <div className="lg:sticky lg:top-28">
            <p className="mb-3 text-meta font-semibold text-ink-500">All policies</p>
            <ul className="space-y-0.5">
              {all.map((x) => (
                <li key={x.slug}>
                  <Link href={`/policies/${x.slug}`} aria-current={x.slug === slug ? "page" : undefined} className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-small transition-colors", x.slug === slug ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-mist")}>
                    <FileText className="size-4 shrink-0 opacity-60" aria-hidden />
                    {x.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/trust" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-small text-ink-700 transition-colors hover:bg-mist">
                  <FileText className="size-4 shrink-0 opacity-60" aria-hidden />
                  Verification &amp; trust
                </Link>
              </li>
            </ul>
          </div>
        </nav>
        <article className="lg:col-span-9">
          {draft && (
            <p className="mb-8 max-w-[46rem] rounded-[var(--radius-card)] bg-mustard-50 px-4 py-3 text-small text-mustard-800 ring-1 ring-mustard-200 ring-inset">
              This policy is a draft published for consultation. Send comments through the{" "}
              <Link href="/contact" className="font-semibold underline underline-offset-4">
                contact form
              </Link>
              .
            </p>
          )}
          <Markdown source={p.body} className="prose-ysb max-w-[46rem] text-[1.0625rem] [&>*:first-child]:mt-0" />
          <p className="mt-12 max-w-[46rem] border-t border-ink-200 pt-6 text-small text-ink-500">Questions about this policy? Contact the YSB team through the contact page. Safeguarding concerns are handled by the designated safeguarding lead.</p>
        </article>
      </div>
    </>
  );
}
