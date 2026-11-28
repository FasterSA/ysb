import { prisma } from "@ysb/db";
import { BLOCKABLE_TYPES, SECTION_TYPE_MAP, cms } from "@ysb/core";
import { Card, CardHeader, EmptyState, PageTitle, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { SectionEditor } from "@/components/section-editor";
import { mediaOptions } from "@/components/cms-ui";
import { createBlock, deleteBlock, saveBlock } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Reusable blocks" };
export default async function Blocks({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const actor = await requireAdmin("content.view");
  const sp = await searchParams;
  const [blocks, media, usage] = await Promise.all([
    cms.listBlocks(actor),
    mediaOptions(),
    prisma.$queryRaw<{ id: string; n: bigint }[]>`SELECT coalesce("draftData"->>'blockId', data->>'blockId') AS id, count(*) AS n FROM "PageSection" WHERE type = 'block' GROUP BY 1`,
  ]);
  const used = new Map(usage.map((u) => [u.id, Number(u.n)]));
  const canPublish = actor.permissions.has("content.publish");
  return (
    <>
      <PageTitle title="Reusable blocks" description="Content you write once and place on many pages with a “Reusable block” section — a shared call to action, a partner strip, a standard FAQ. Saving a block updates every page that uses it." />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {blocks.length ? (
            blocks.map((b) => {
              const def = SECTION_TYPE_MAP[b.type];
              const n = used.get(b.id) ?? 0;
              return (
                <details key={b.id} open={sp.edit === b.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="font-medium">{b.name}</span>
                    <span className="text-sm text-ink-500">{def?.label ?? b.type}</span>
                    <span className="ml-auto text-xs text-ink-500">
                      Used in {n} section{n === 1 ? "" : "s"} · updated {fmtDate(b.updatedAt)}
                    </span>
                  </summary>
                  <div className="border-t border-ink-100 p-5">
                    {def && canPublish ? (
                      <SectionEditor action={saveBlock} sectionId={b.id} fields={def.fields} initial={b.data as Record<string, unknown>} media={media} hideDraft publishLabel={n ? `Save — updates ${n} section${n === 1 ? "" : "s"}` : "Save block"} extra={<FInput name="name" label="Block name (internal)" defaultValue={b.name} className="mb-3 max-w-md" />} />
                    ) : (
                      <p className="text-sm text-ink-500">Blocks are live wherever they're placed, so only publishers can change them.</p>
                    )}
                    {canPublish && (
                      <div className="mt-4 border-t border-ink-100 pt-4">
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
            <EmptyState title="No reusable blocks yet" body="Create one, fill it in, then add a “Reusable block” section to any page." />
          )}
        </div>
        {canPublish && (
          <Card className="h-fit">
            <CardHeader title="New block" />
            <ActionForm action={createBlock} className="space-y-3 p-5">
              <FInput name="name" label="Name" required placeholder="e.g. Join YSB banner" />
              <FSelect name="type" label="Type" options={BLOCKABLE_TYPES.map((t) => ({ value: t, label: SECTION_TYPE_MAP[t].label }))} defaultValue="cta" />
              <Submit size="sm">Create block</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
