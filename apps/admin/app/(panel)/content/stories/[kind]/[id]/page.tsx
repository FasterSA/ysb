import { notFound } from "next/navigation";
import { prisma } from "@ysb/db";
import { env } from "@ysb/core";
import { Alert, Card, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea } from "@/components/form";
import { articleStatus, saveArticle } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export default async function ArticleEditor({ params, searchParams }: { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const actor = await requireAdmin("content.view");
  const { kind: k, id } = await params;
  const kind = k === "news" ? "news" : "story";
  const row = id === "new" ? null : kind === "story" ? await prisma.story.findUnique({ where: { id } }) : await prisma.newsArticle.findUnique({ where: { id } });
  if (id !== "new" && !row) notFound();
  const media = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const cats = kind === "story" ? ["Founder interview", "Startup success story", "Entrepreneurial journey", "Lessons from failure", "Campus innovation", "Industry insights", "Article"] : ["News", "Announcements", "Awards", "Events", "Campus Network", "Governance", "Programs", "Learning", "Press release"];
  const canPublish = actor.permissions.has("content.publish");
  return (
    <>
      <PageTitle title={row ? row.title : `New ${kind === "story" ? "story" : "news article"}`} description={row ? <><StatusBadge status={row.status} />{row.status === "PUBLISHED" && <> · <a className="text-brand-700" target="_blank" href={`${env.appUrl}/${kind === "story" ? "stories" : "news"}/${row.slug}`}>view ↗</a></>}</> : undefined} actions={row && canPublish ? (
        <>
          {row.status === "PUBLISHED" ? <ActionButton action={articleStatus} fields={{ kind, id: row.id, status: "DRAFT" }} size="md">Unpublish</ActionButton> : <ActionButton action={articleStatus} fields={{ kind, id: row.id, status: "PUBLISHED" }} variant="primary" size="md">Publish</ActionButton>}
          <ActionButton action={articleStatus} fields={{ kind, id: row.id, status: "DELETE" }} variant="danger" size="md" confirm="Delete this article?" confirmLabel="Delete">Delete</ActionButton>
        </>
      ) : undefined} />
      {(await searchParams).saved && <Alert tone="success" className="mb-4">Saved.</Alert>}
      <Card className="p-6">
        <ActionForm action={saveArticle} className="space-y-4">
          <input type="hidden" name="kind" value={kind} />
          {row && <input type="hidden" name="id" value={row.id} />}
          <FInput name="title" label="Title" required defaultValue={row?.title} />
          <FInput name="excerpt" label="Excerpt" required defaultValue={row?.excerpt} />
          <div className="grid gap-4 md:grid-cols-3">
            <FSelect name="category" label="Category" options={cats.map((c) => ({ value: c, label: c }))} defaultValue={row?.category ?? cats[0]} />
            <FInput name="authorName" label="Author" required defaultValue={row?.authorName ?? actor.name} />
            <FSelect name="coverKey" label="Cover image" placeholder="None" options={media.map((m) => ({ value: m.key, label: m.alt || m.fileName }))} defaultValue={row?.coverKey ?? ""} />
          </div>
          <FTextarea name="body" label="Body (Markdown: ## heading, - list, **bold**, [link](https://…))" required rows={16} defaultValue={row?.body} />
          <FCheckbox name="featured" label="Featured" defaultChecked={row?.featured} />
          <div className="flex gap-2">
            <button name="publish" value="0" className="h-10 rounded-lg border border-ink-300 px-4 text-sm hover:bg-ink-50">Save draft</button>
            {canPublish && <button name="publish" value="1" className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">Save & publish</button>}
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
