import Link from "next/link";
import { learning } from "@ysb/core";
import { ButtonLink, Card, EmptyState, PageTitle, Progress } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function MyLearning() {
  const actor = await requireActor();
  const list = await learning.myLearning(actor);
  return (
    <>
      <PageTitle title="Learning" description="Progress across courses and guides." actions={<ButtonLink href="/learn">Learning Hub</ButtonLink>} />
      {list.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map(({ course, done, total }) => (
            <Card key={course.id} className="p-5">
              <Link href={`/learn/${course.slug}`} className="font-semibold hover:text-brand-800">{course.title}</Link>
              <p className="mt-1 mb-3 text-sm text-ink-500">{done} of {total} lessons · {done >= total ? "Completed" : "In progress"}</p>
              <Progress value={total ? (done / total) * 100 : 0} />
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="Start a course" body="Courses track your progress and award a certificate when completed." action={<ButtonLink href="/learn">Browse courses</ButtonLink>} />
      )}
    </>
  );
}
