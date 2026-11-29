import Link from "next/link";
import { prisma, Prisma } from "@ysb/db";
import { cms, env, PAGE_TEMPLATES, type ContentStatus } from "@ysb/core";
import { Badge, ButtonLink, Card, CardHeader, PageTitle, StatusBadge, Table, Tabs, Td, fmtDate } from "@ysb/ui";
import { ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { createPage } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";
import { pagePath } from "@/lib/refs";

export const metadata = { title: "Pages" };

const FILTERS: { key: string; label: string; where: object }[] = [
  { key: "all", label: "All", where: {} },
  { key: "live", label: "Live", where: { publishedAt: { not: null }, status: { not: "ARCHIVED" } } },
  { key: "draft", label: "Drafts", where: { status: "DRAFT" } },
  { key: "review", label: "In review", where: { status: { in: ["REVIEW", "APPROVED"] as ContentStatus[] } } },
  { key: "scheduled", label: "Scheduled", where: { status: "SCHEDULED" } },
  { key: "archived", label: "Archived", where: { status: "ARCHIVED" } },
];

export default async function Pages({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; template?: string }> }) {
  const actor = await requireAdmin("content.view");
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.key === sp.f) ?? FILTERS[0];
  const q = sp.q?.trim().slice(0, 80);
  const [pages, queue, customTemplates] = await Promise.all([
    prisma.page.findMany({
      where: { deletedAt: null, ...filter.where, ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}) },
      orderBy: [{ isSystem: "desc" }, { title: "asc" }],
      include: { _count: { select: { sections: true } }, sections: { where: { OR: [{ draftData: { not: Prisma.DbNull } }, { draftStyles: { not: Prisma.DbNull } }, { status: { not: "PUBLISHED" } }] }, select: { id: true } } },
    }),
    cms.workflowQueue(actor),
    cms.listTemplates(actor),
  ]);
  const templateOpts = [
    ...customTemplates.map((t) => ({ value: t.slug, label: `[Custom] ${t.name}${t.description ? ` — ${t.description}` : ""}` })),
    ...Object.entries(PAGE_TEMPLATES).map(([value, t]) => ({ value, label: `${t.label} — ${t.description}` })),
  ];
  const defaultTemplate = sp.template || customTemplates.find((t) => t.isDefault)?.slug || "information";
  return (
    <>
      <PageTitle
        title="Pages"
        description="Every informational page on the website. Edit sections, SEO and publishing; changes go live when published."
        actions={queue.length > 0 ? <ButtonLink href="/content/review" size="sm" variant="outline">Review queue ({queue.length})</ButtonLink> : undefined}
      />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div>
          <form className="mb-3 flex gap-2">
            <input type="hidden" name="f" value={filter.key} />
            <input name="q" defaultValue={q} placeholder="Search pages by name or address" className="h-9 flex-1 rounded-lg border border-ink-300 bg-white px-3 text-sm" aria-label="Search pages" />
            <button className="h-9 rounded-lg border border-ink-300 bg-white px-3 text-sm hover:bg-ink-50">Search</button>
          </form>
          <Tabs current={filter.key} tabs={FILTERS.map((f) => ({ key: f.key, label: f.label, href: `?f=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ""}` }))} />
          <Card>
            <Table head={["Page", "Address", "Status", "Updated"]}>
              {pages.map((p) => (
                <tr key={p.id}>
                  <Td>
                    <Link href={`/content/pages/${p.id}`} className="font-medium hover:text-brand-800">
                      {p.title}
                    </Link>{" "}
                    {p.isSystem && <Badge>System</Badge>}
                    <span className="block text-xs text-ink-500">{p._count.sections} sections{p.noIndex ? " · hidden from search" : ""}</span>
                  </Td>
                  <Td>
                    <a href={env.appUrl + pagePath(p.slug)} target="_blank" className="font-mono text-xs text-brand-700">
                      {pagePath(p.slug)}
                    </a>
                  </Td>
                  <Td>
                    <span className="flex flex-wrap items-center gap-1">
                      {cms.isLive(p) ? <Badge tone="green">Live</Badge> : <Badge>Offline</Badge>}
                      {p.status !== "PUBLISHED" && <StatusBadge status={p.status} />}
                      {p.sections.length > 0 && cms.isLive(p) && <Badge tone="amber">Pending changes</Badge>}
                    </span>
                    {p.status === "SCHEDULED" && p.scheduledAt && <span className="block text-xs text-ink-500">Goes live {fmtDate(p.scheduledAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>}
                  </Td>
                  <Td className="text-ink-500">{fmtDate(p.updatedAt)}</Td>
                </tr>
              ))}
              {!pages.length && (
                <tr>
                  <Td colSpan={4} className="py-8 text-center text-ink-500">
                    No pages match.
                  </Td>
                </tr>
              )}
            </Table>
          </Card>
        </div>
        {actor.permissions.has("content.edit") && (
          <Card className="h-fit">
            <CardHeader title="Create a page" description="Custom pages are published at /p/your-address. Start from a template and change anything." />
            <ActionForm action={createPage} className="space-y-3 p-5">
              <FInput name="title" label="Page name" required />
              <FInput name="slug" label="Address" required hint="lowercase-with-dashes, e.g. startup-week" />
              <FSelect name="template" label="Template" options={templateOpts} defaultValue={defaultTemplate} />
              <FInput name="seoTitle" label="SEO title" hint="Optional. Max 70 characters." maxLength={70} />
              <FInput name="seoDescription" label="Meta description" hint="Optional. Max 170 characters." maxLength={170} />
              <Submit size="sm">Create page</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
