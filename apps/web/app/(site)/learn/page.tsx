import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, FileText, LayoutTemplate, Newspaper, PlayCircle, Users } from "lucide-react";
import { learning } from "@ysb/core";
import { cn } from "@ysb/ui";
import { DirectoryRoot } from "@/components/directory-client";
import { DirectoryBar, DirectoryEmpty, Results, qs } from "@/components/filters";
import { PageHeader } from "@/components/page-header";
import { Chip } from "@/components/site";

export const metadata: Metadata = { title: "Learning Hub", description: "Practical, bilingual guides and courses, from trade licence to term sheet." };

const FORMAT_ICON: Record<string, typeof BookOpen> = { Course: BookOpen, Guide: FileText, Article: Newspaper, Video: PlayCircle, Workshop: Users, Template: LayoutTemplate };

export default async function Learn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [courses, paths] = await Promise.all([learning.listCourses(sp), learning.listPaths()]);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "page");
  return (
    <>
      <PageHeader eyebrow="YSB Academy" title="Practical guides and courses for founders." body="Bilingual, practical and free: from validating an idea and getting a trade licence to pricing, pitching and term sheets." crumbs={[{ label: "Learning Hub" }]} />
      <DirectoryRoot className="container-page py-10 lg:py-12">
        {paths.length > 0 && (
          <section aria-labelledby="paths" className="mb-12">
            <h2 id="paths" className="title mb-4">
              Learning paths
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {paths.map((p) => {
                const on = sp.path === p.slug;
                return (
                  <li key={p.id}>
                    <Link href={on ? qs("/learn", sp, { path: undefined }) : qs("/learn", sp, { path: p.slug })} aria-current={on ? "true" : undefined} className={cn("group flex h-full flex-col rounded-[var(--radius-panel)] p-6 transition-colors", on ? "on-dark bg-forest text-white" : "bg-mist hover:bg-mist-200")}>
                      <p className={cn("text-meta font-medium", on ? "text-brand-200" : "text-brand-700")}>{p.courses.length} items</p>
                      <p className="display-3 mt-2">{p.title}</p>
                      <p className={cn("mt-2 text-small", on ? "text-white/75" : "text-ink-600")}>{p.summary}</p>
                      <span className={cn("mt-auto pt-5 text-small font-semibold", on ? "text-white" : "text-brand-700")}>{on ? "Showing this path. Show all" : "Follow this path"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <DirectoryBar
          action="/learn"
          q={sp.q}
          qPlaceholder="Search guides and courses"
          values={sp}
          count={courses.length}
          noun={["resource", "resources"]}
          filters={[
            { name: "level", label: "Level", options: ["Beginner", "Intermediate", "Advanced"].map((v) => ({ value: v, label: v })) },
            { name: "format", label: "Format", options: ["Course", "Guide", "Article", "Video", "Workshop", "Template"].map((v) => ({ value: v, label: v })) },
            { name: "path", label: "Path", options: paths.map((p) => ({ value: p.slug, label: p.title })) },
          ]}
        />
        <Results>
          {courses.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c) => {
                const Icon = FORMAT_ICON[c.format] ?? BookOpen;
                return (
                  <article key={c.id} className="group relative flex flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-5 transition-colors duration-200 hover:border-brand-300">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-meta font-semibold text-brand-700">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        {c.format}
                      </span>
                      <Chip tone="line">{c.level}</Chip>
                    </div>
                    <h3 className="title mt-4">
                      <Link href={`/learn/${c.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-800">
                        {c.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-small text-ink-600">{c.summary}</p>
                    <p className="mt-auto flex flex-wrap gap-x-3 pt-5 text-meta text-ink-500">
                      <span>{c.durationMin} min</span>
                      <span>
                        {c._count.lessons} lesson{c._count.lessons === 1 ? "" : "s"}
                      </span>
                      <span>{c.language}</span>
                    </p>
                  </article>
                );
              })}
            </div>
          ) : (
            <DirectoryEmpty title={filtered ? "No learning resources match" : "No learning resources yet"} body={filtered ? "Try another level or format." : "Courses and guides appear here once published."} clearHref={filtered ? "/learn" : undefined} />
          )}
        </Results>
      </DirectoryRoot>
    </>
  );
}
