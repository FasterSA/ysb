import Link from "next/link";
import { prisma } from "@ysb/db";
import { ButtonLink, Card, PageTitle, StatusBadge, Table, Tabs, Td, fmtDate } from "@ysb/ui";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Stories & news" };
export default async function Stories({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireAdmin("content.view");
  const kind = (await searchParams).kind === "news" ? "news" : "story";
  const rows = kind === "story" ? await prisma.story.findMany({ where: { deletedAt: null }, orderBy: { updatedAt: "desc" } }) : await prisma.newsArticle.findMany({ where: { deletedAt: null }, orderBy: { updatedAt: "desc" } });
  return (
    <>
      <PageTitle title="Stories & news" description="Draft → published workflow. Founder interviews, success stories, articles, news and announcements." actions={<ButtonLink href={`/content/stories/${kind}/new`} size="sm">New {kind === "story" ? "story" : "news article"}</ButtonLink>} />
      <Tabs current={kind} tabs={[{ key: "story", label: "Founder stories", href: "?kind=story" }, { key: "news", label: "News & announcements", href: "?kind=news" }]} />
      <Card>
        <Table head={["Title", "Category", "Author", "Status", "Published", "Updated"]}>
          {rows.map((r) => (
            <tr key={r.id}><Td><Link href={`/content/stories/${kind}/${r.id}`} className="font-medium hover:text-brand-800">{r.title}</Link>{r.featured && <span className="ml-2 text-xs text-brand-700">Featured</span>}</Td><Td className="text-ink-500">{r.category}</Td><Td className="text-ink-500">{r.authorName}</Td><Td><StatusBadge status={r.status} /></Td><Td className="text-ink-500">{fmtDate(r.publishedAt)}</Td><Td className="text-ink-500">{fmtDate(r.updatedAt)}</Td></tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
