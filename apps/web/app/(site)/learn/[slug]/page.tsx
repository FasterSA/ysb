import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, ExternalLink, PlayCircle } from "lucide-react";
import { learning } from "@ysb/core";
import { ButtonLink, Markdown, Progress, cn } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { Chip } from "@/components/site";
import { completeLessonAction, saveItemAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await learning.getCourse((await params).slug, null);
  return r ? { title: r.course.title, description: r.course.summary } : {};
}

export default async function Course({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const actor = await getActor();
  const r = await learning.getCourse(slug, actor);
  if (!r) notFound();
  const { course: c, completed } = r;
  const idx = Math.max(0, c.lessons.findIndex((l) => l.id === sp.lesson));
  const current = c.lessons[idx];
  const next = c.lessons[idx + 1];
  const prev = idx > 0 ? c.lessons[idx - 1] : null;
  const pct = c.lessons.length ? (completed.size / c.lessons.length) * 100 : 0;
  const path = `/learn/${slug}?lesson=${current?.id ?? ""}`;
  return (
    <>
      <PageHeader eyebrow="Learning Hub" title={c.title} body={c.summary} crumbs={[{ label: "Learning Hub", href: "/learn" }, { label: c.title }]}>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="brand">{c.format}</Chip>
          <Chip tone="line">{c.level}</Chip>
          <Chip tone="line">{c.durationMin} min</Chip>
          <Chip tone="line">{c.language}</Chip>
          <span className="mx-1 hidden h-5 w-px bg-ink-300 sm:block" aria-hidden />
          {actor && (
            <ActionButton action={saveItemAction} fields={{ type: "COURSE", itemId: c.id, path: `/learn/${slug}` }}>
              Save
            </ActionButton>
          )}
          {c.resourceUrl && (
            <a href={c.resourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-small font-semibold text-brand-700 link-underline">
              Open resource <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
      </PageHeader>
      <div className="container-page grid grid-cols-1 gap-10 py-12 lg:grid-cols-12 lg:gap-12">
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="lg:sticky lg:top-28">
            {actor && c.lessons.length > 0 && (
              <div className="mb-5">
                <p className="mb-2 flex justify-between text-small">
                  <span className="font-semibold">Your progress</span>
                  <span className="text-ink-600">
                    {completed.size} of {c.lessons.length}
                  </span>
                </p>
                <Progress value={pct} />
              </div>
            )}
            <p className="mb-2 text-meta font-semibold text-ink-500">Lessons</p>
            <ol className="space-y-0.5">
              {c.lessons.map((l, i) => {
                const on = l.id === current?.id;
                return (
                  <li key={l.id}>
                    <Link href={`/learn/${slug}?lesson=${l.id}`} scroll={false} aria-current={on ? "step" : undefined} className={cn("flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-small transition-colors", on ? "bg-brand-50 font-semibold text-brand-900" : "text-ink-700 hover:bg-mist")}>
                      {completed.has(l.id) ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-600" aria-label="Completed" /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-300" aria-hidden />}
                      <span className="flex-1">
                        <span className="text-ink-400">{i + 1}.</span> {l.title}
                      </span>
                      <span className="text-meta font-normal text-ink-400">{l.durationMin}m</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>
        <article className="lg:col-span-8 xl:col-span-9">
          {current ? (
            <div className="max-w-[46rem]">
              <p className="text-meta font-medium text-ink-500">
                Lesson {idx + 1} of {c.lessons.length}
              </p>
              <h2 className="display-3 mt-2">{current.title}</h2>
              {current.videoUrl && (
                <a href={current.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-mist px-4 py-2.5 text-small font-semibold text-brand-800 hover:bg-mist-200">
                  <PlayCircle className="size-5" aria-hidden /> Watch the video
                </a>
              )}
              <Markdown source={current.body} className="prose-ysb mt-2 text-[1.0625rem]" />
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink-200 pt-6">
                <div>
                  {!actor ? (
                    <ButtonLink href={`/login?next=/learn/${slug}`} variant="outline">
                      Log in to track progress
                    </ButtonLink>
                  ) : completed.has(current.id) ? (
                    <span className="inline-flex items-center gap-2 text-small font-semibold text-brand-700">
                      <CheckCircle2 className="size-5" aria-hidden /> Completed
                    </span>
                  ) : (
                    <ActionButton action={completeLessonAction} fields={{ id: current.id, path }} variant="primary" size="md">
                      Mark complete
                    </ActionButton>
                  )}
                </div>
                <div className="flex gap-2">
                  {prev && (
                    <ButtonLink href={`/learn/${slug}?lesson=${prev.id}`} variant="ghost">
                      Previous lesson
                    </ButtonLink>
                  )}
                  {next && (
                    <ButtonLink href={`/learn/${slug}?lesson=${next.id}`} variant="outline">
                      Next lesson
                    </ButtonLink>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-[var(--radius-panel)] bg-mist p-8 text-body text-ink-600">Lessons are being prepared. Check back soon.</p>
          )}
        </article>
      </div>
    </>
  );
}
