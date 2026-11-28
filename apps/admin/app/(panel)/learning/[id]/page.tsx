import { notFound } from "next/navigation";
import { prisma } from "@ysb/db";
import { env } from "@ysb/core";
import { Card, CardHeader, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { courseStatus, deleteLesson, saveCourse, saveLesson } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export default async function CourseAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("learning.manage");
  const { id } = await params;
  const [c, paths] = await Promise.all([prisma.course.findUnique({ where: { id }, include: { lessons: { orderBy: { sortOrder: "asc" } } } }), prisma.learningPath.findMany()]);
  if (!c) notFound();
  return (
    <>
      <PageTitle title={c.title} description={<><StatusBadge status={c.status} /> · <a className="text-brand-700" target="_blank" href={`${env.appUrl}/learn/${c.slug}`}>public page ↗</a></>} actions={c.status !== "PUBLISHED" ? <ActionButton action={courseStatus} fields={{ id, status: "PUBLISHED" }} variant="primary" size="md">Publish</ActionButton> : <ActionButton action={courseStatus} fields={{ id, status: "DRAFT" }} size="md">Unpublish</ActionButton>} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {c.lessons.map((l, i) => (
            <details key={l.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
              <summary className="cursor-pointer px-5 py-3 font-medium">{i + 1}. {l.title}</summary>
              <div className="border-t border-ink-100 p-5">
                <ActionForm action={saveLesson} className="space-y-3">
                  <input type="hidden" name="id" value={l.id} /><input type="hidden" name="courseId" value={id} />
                  <FInput name="title" label="Title" defaultValue={l.title} />
                  <FTextarea name="body" label="Content (Markdown)" rows={8} defaultValue={l.body} />
                  <div className="grid grid-cols-2 gap-3"><FInput name="videoUrl" label="Video URL" defaultValue={l.videoUrl ?? ""} /><FInput name="durationMin" label="Minutes" type="number" defaultValue={l.durationMin} /></div>
                  <Submit size="sm">Save lesson</Submit>
                </ActionForm>
                <ActionButton action={deleteLesson} fields={{ id: l.id, courseId: id }} variant="ghost" className="mt-2" confirm="Delete lesson? Learner progress for it is removed." confirmLabel="Delete">Delete lesson</ActionButton>
              </div>
            </details>
          ))}
          <Card>
            <CardHeader title="Add lesson" />
            <ActionForm action={saveLesson} className="space-y-3 p-5" onSuccessReset>
              <input type="hidden" name="courseId" value={id} />
              <FInput name="title" label="Title" required />
              <FTextarea name="body" label="Content (Markdown)" rows={6} required />
              <div className="grid grid-cols-2 gap-3"><FInput name="videoUrl" label="Video URL" /><FInput name="durationMin" label="Minutes" type="number" defaultValue={10} /></div>
              <Submit size="sm">Add lesson</Submit>
            </ActionForm>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader title="Course details" />
          <ActionForm action={saveCourse} className="space-y-3 p-5">
            <input type="hidden" name="id" value={id} />
            <FInput name="title" label="Title" defaultValue={c.title} />
            <FTextarea name="summary" label="Summary" defaultValue={c.summary} />
            <div className="grid grid-cols-2 gap-3">
              <FSelect name="format" label="Format" options={["Course", "Guide", "Article", "Video", "Workshop", "Template"].map((v) => ({ value: v, label: v }))} defaultValue={c.format} />
              <FSelect name="level" label="Level" options={["Beginner", "Intermediate", "Advanced"].map((v) => ({ value: v, label: v }))} defaultValue={c.level} />
              <FSelect name="language" label="Language" options={["English", "Bangla", "English & Bangla"].map((v) => ({ value: v, label: v }))} defaultValue={c.language} />
              <FInput name="durationMin" label="Minutes" type="number" defaultValue={c.durationMin} />
            </div>
            <FSelect name="pathId" label="Path" placeholder="None" options={paths.map((p) => ({ value: p.id, label: p.title }))} defaultValue={c.pathId ?? ""} />
            <FInput name="resourceUrl" label="Resource link" defaultValue={c.resourceUrl ?? ""} />
            <Submit size="sm">Save</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
