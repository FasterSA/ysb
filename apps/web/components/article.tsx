import { fmtDate } from "@ysb/ui";
import { Breadcrumbs, Chip } from "./site";

export const readingMinutes = (md: string) => Math.max(1, Math.round(md.split(/\s+/).filter(Boolean).length / 220));

/** Long-form article header: centred reading column, category, title, standfirst and byline. */
export function ArticleHeader({ crumbs, category, title, standfirst, author, date, minutes }: { crumbs: { label: string; href?: string }[]; category: string; title: string; standfirst?: string | null; author?: string | null; date: Date | null; minutes: number }) {
  return (
    <header className="border-b border-mist-200 bg-mist">
      <div className="container-page pt-8 pb-12 lg:pt-10 lg:pb-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, ...crumbs]} />
        <div className="mx-auto max-w-[46rem]">
          <Chip tone="brand">{category}</Chip>
          <h1 className="display-page mt-5">{title}</h1>
          {standfirst && <p className="mt-5 text-lead text-ink-600">{standfirst}</p>}
          <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-500">
            {author && <span className="font-medium text-ink-800">{author}</span>}
            <time dateTime={date?.toISOString()}>{fmtDate(date, { day: "numeric", month: "long", year: "numeric" })}</time>
            <span>{minutes} min read</span>
          </p>
        </div>
      </div>
    </header>
  );
}

export const articleProse = "prose-ysb text-[1.125rem] [&_p]:leading-[1.75] [&_p]:text-ink-800 [&>p:first-child]:mt-0";
