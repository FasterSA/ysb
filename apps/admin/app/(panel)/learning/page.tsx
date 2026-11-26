import Link from "next/link";
import { prisma } from "@ysb/db";
import { learning } from "@ysb/core";
import { Card, CardHeader, PageTitle, StatusBadge, Table, Td } from "@ysb/ui";
import { ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { saveCourse, savePath } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Learning" };
export default async function Learning() {
  const actor = await requireAdmin("learning.manage");
  const [stats, paths] = await Promise.all([learning.learningStats(actor), prisma.learningPath.findMany({ orderBy: { sortOrder: "asc" } })]);
  return (
    <>
      <PageTitle title="Learning" description="Courses, guides, videos and templates, plus learner progress." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <Table head={["Course", "Format", "Lessons", "Learners", "Completed", "Status"]} minWidth={640}>
            {stats.map(({ course: c, learners, completed }) => (
              <tr key={c.id}><Td><Link href={`/learning/${c.id}`} className="font-medium hover:text-brand-800">{c.title}</Link></Td><Td className="text-ink-500">{c.format} · {c.level}</Td><Td className="tabular-nums">{c._count.lessons}</Td><Td className="tabular-nums">{learners}</Td><Td className="tabular-nums">{completed}</Td><Td><StatusBadge status={c.status} /></Td></tr>
            ))}
          </Table>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="New course or resource" />
            <ActionForm action={saveCourse} className="space-y-3 p-5">
              <FInput name="title" label="Title" required />
              <FInput name="summary" label="Summary" required />
              <div className="grid grid-cols-2 gap-3">
                <FSelect name="format" label="Format" options={["Course", "Guide", "Article", "Video", "Workshop", "Template"].map((v) => ({ value: v, label: v }))} />
                <FSelect name="level" label="Level" options={["Beginner", "Intermediate", "Advanced"].map((v) => ({ value: v, label: v }))} />
                <FSelect name="language" label="Language" options={["English", "Bangla", "English & Bangla"].map((v) => ({ value: v, label: v }))} />
                <FInput name="durationMin" label="Minutes" type="number" defaultValue={30} />
              </div>
              <FSelect name="pathId" label="Learning path" placeholder="None" options={paths.map((p) => ({ value: p.id, label: p.title }))} />
              <FInput name="resourceUrl" label="External resource / file link" />
              <Submit size="sm">Create draft</Submit>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader title="Learning paths" />
            <ul className="divide-y divide-ink-100 text-sm">{paths.map((p) => <li key={p.id} className="px-5 py-2">{p.title} <span className="text-ink-500">· {p.summary}</span></li>)}</ul>
            <ActionForm action={savePath} className="flex flex-wrap items-end gap-2 border-t border-ink-100 p-5" onSuccessReset>
              <FInput name="title" label="Path title" required /><FInput name="summary" label="Summary" /><Submit size="md" variant="outline">Add path</Submit>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
