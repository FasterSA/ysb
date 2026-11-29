import Link from "next/link";
import { BLOCKABLE_TYPES, SECTION_TYPE_MAP, cms } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { SectionEditor } from "@/components/section-editor";
import { mediaOptions } from "@/components/cms-ui";
import { createBlock, deleteBlock, duplicateBlock, saveBlock } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Reusable blocks" };

export default async function Blocks({ searchParams }: { searchParams: Promise<{ edit?: string; q?: string; cat?: string }> }) {
  const actor = await requireAdmin("content.view");
  const sp = await searchParams;
  const [blocks, allBlocks, media] = await Promise.all([
    cms.listBlocks(actor, { q: sp.q, category: sp.cat }),
    cms.listBlocks(actor),
    mediaOptions(),
  ]);
  const categories = [...new Set(allBlocks.map((b) => b.category))].sort();
  const usageByBlock = new Map<string, { pageId: string; title: string; slug: string }[]>();
  for (const b of blocks) {
    usageByBlock.set(b.id, await cms.blockUsagePages(b.id));
  }
  const canPublish = actor.permissions.has("content.publish");

  return (
    <>
      <PageTitle title="Reusable blocks" description="Content written once and placed across any number of pages. Categorise, search, duplicate, and track exact page usage." />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          <form className="flex flex-wrap gap-2">
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search blocks…" className="h-9 flex-1 rounded-lg border border-ink-300 bg-white px-3 text-sm" />
            <select name="cat" defaultValue={sp.cat ?? ""} className="h-9 rounded-lg border border-ink-300 bg-white px-3 text-sm">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button className="h-9 rounded-lg border border-ink-300 bg-white px-3 text-sm hover:bg-ink-50">Filter</button>
          </form>

          {blocks.length ? (
            blocks.map((b) => {
              const def = SECTION_TYPE_MAP[b.type];
              const usedPages = usageByBlock.get(b.id) ?? [];
              const n = usedPages.length;
              return (
                <details key={b.id} open={sp.edit === b.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="font-medium">{b.name}</span>
                    <Badge tone="outline">{b.category}</Badge>
                    <span className="text-sm text-ink-500">{def?.label ?? b.type}</span>
                    <span className="ml-auto text-xs text-ink-500">
                      Used on {n} page{n === 1 ? "" : "s"} · updated {fmtDate(b.updatedAt)}
                    </span>
                  </summary>
                  <div className="border-t border-ink-100 p-5">
                    {usedPages.length > 0 && (
                      <div className="mb-4 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
                        <span className="font-medium">Used on: </span>
                        {usedPages.map((p, i) => (
                          <span key={p.pageId}>
                            {i > 0 && ", "}
                            <Link href={`/content/pages/${p.pageId}`} className="text-brand-700 underline">
                              {p.title}
                            </Link>
                          </span>
                        ))}
                      </div>
                    )}
                    {def && canPublish ? (
                      <SectionEditor
                        action={saveBlock}
                        sectionId={b.id}
                        fields={def.fields}
                        initial={b.data as Record<string, unknown>}
                        media={media}
                        hideDraft
                        publishLabel={n ? `Save — updates ${n} page${n === 1 ? "" : "s"}` : "Save block"}
                        extra={
                          <div className="mb-3 grid gap-3 sm:grid-cols-2">
                            <FInput name="name" label="Block name (internal)" defaultValue={b.name} />
                            <FInput name="category" label="Category" defaultValue={b.category} />
                          </div>
                        }
                      />
                    ) : (
                      <p className="text-sm text-ink-500">Blocks are live wherever they're placed, so only publishers can change them.</p>
                    )}
                    {canPublish && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                        <ActionButton action={duplicateBlock} fields={{ id: b.id }} variant="outline">
                          Duplicate block
                        </ActionButton>
                        <ActionButton action={deleteBlock} fields={{ id: b.id }} variant="ghost" confirm="Delete this block?" confirmLabel="Delete">
                          Delete block
                        </ActionButton>
                      </div>
                    )}
                  </div>
                </details>
              );
            })
          ) : (
            <EmptyState title="No reusable blocks match" body="Create one, fill it in, then add a “Reusable block” section to any page." />
          )}
        </div>
        {canPublish && (
          <Card className="h-fit">
            <CardHeader title="New block" />
            <ActionForm action={createBlock} className="space-y-3 p-5">
              <FInput name="name" label="Name" required placeholder="e.g. Join YSB banner" />
              <FInput name="category" label="Category" defaultValue="General" placeholder="e.g. CTAs, Banners, FAQs" />
              <FSelect name="type" label="Type" options={BLOCKABLE_TYPES.map((t) => ({ value: t, label: SECTION_TYPE_MAP[t].label }))} defaultValue="cta" />
              <Submit size="sm">Create block</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
