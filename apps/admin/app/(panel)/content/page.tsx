import Link from "next/link";
import { content, env } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, StatusBadge, Table, Td, fmtDate } from "@ysb/ui";
import { ActionForm, FInput, Submit } from "@/components/form";
import { createPage } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Pages" };
export default async function Pages() {
  const actor = await requireAdmin("content.view");
  const pages = await content.adminListPages(actor);
  const url = (slug: string) => (["home"].includes(slug) ? "/" : ["about", "programs", "trust", "campus"].includes(slug) ? `/${slug}` : `/p/${slug}`);
  return (
    <>
      <PageTitle title="Pages" description="Edit page sections — text, images, buttons, links, visibility and order. Changes go live when published." />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <Table head={["Page", "Address", "Sections", "Status", "Updated"]}>
            {pages.map((p) => (
              <tr key={p.id}>
                <Td><Link href={`/content/pages/${p.id}`} className="font-medium hover:text-brand-800">{p.title}</Link> {p.isSystem && <Badge>System</Badge>}</Td>
                <Td><a href={env.appUrl + url(p.slug)} target="_blank" className="font-mono text-xs text-brand-700">{url(p.slug)}</a></Td>
                <Td className="tabular-nums">{p._count.sections}</Td>
                <Td><StatusBadge status={p.status} /></Td>
                <Td className="text-ink-500">{fmtDate(p.updatedAt)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        {actor.permissions.has("content.edit") && (
          <Card className="h-fit">
            <CardHeader title="Create custom page" description="Published at /p/your-address" />
            <ActionForm action={createPage} className="space-y-3 p-5">
              <FInput name="title" label="Title" required />
              <FInput name="slug" label="Address" required hint="lowercase-with-dashes" />
              <FInput name="seoTitle" label="SEO title" />
              <FInput name="seoDescription" label="SEO description" />
              <Submit size="sm">Create page</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
