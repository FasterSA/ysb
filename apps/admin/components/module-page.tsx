import { type Actor } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm } from "./form";
import { moduleOp, saveModuleItem } from "@/app/actions/cms";

type Item = Record<string, unknown> & { id: string; status: string };

/**
 * List + edit layout shared by the FAQs, testimonials and partners modules.
 * `fields` renders the form fields for one item (or a blank one when creating).
 */
export function ModulePage({ module, title, description, items, actor, itemTitle, itemMeta, fields, empty }: { module: "faq" | "testimonial" | "partner"; title: string; description: string; items: Item[]; actor: Actor; itemTitle: (i: Item) => string; itemMeta?: (i: Item) => React.ReactNode; fields: (i?: Item) => React.ReactNode; empty: string }) {
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");
  const buttons = (published: boolean) => (
    <div className="flex flex-wrap gap-2 pt-1">
      <button name="publish" value="0" className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">
        {published ? "Save changes" : "Save draft"}
      </button>
      {canPublish && !published && (
        <button name="publish" value="1" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">
          Save & publish
        </button>
      )}
    </div>
  );
  return (
    <>
      <PageTitle title={title} description={description} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {items.length ? (
            items.map((it, idx) => {
              const published = it.status === "PUBLISHED";
              return (
                <details key={it.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="text-xs text-ink-400 tabular-nums">{idx + 1}</span>
                    <span className="font-medium">{itemTitle(it)}</span>
                    {itemMeta?.(it)}
                    <span className="ml-auto">{published ? <Badge tone="green">Published</Badge> : <StatusBadge status={it.status} />}</span>
                  </summary>
                  <div className="space-y-4 border-t border-ink-100 p-5">
                    {canPublish && (
                      <div className="flex flex-wrap gap-1">
                        <ActionButton action={moduleOp} fields={{ module, id: it.id, op: "up" }} variant="ghost">↑ Move up</ActionButton>
                        <ActionButton action={moduleOp} fields={{ module, id: it.id, op: "down" }} variant="ghost">↓ Move down</ActionButton>
                        {published && <ActionButton action={moduleOp} fields={{ module, id: it.id, op: "unpublish" }} variant="ghost">Unpublish</ActionButton>}
                        <ActionButton action={moduleOp} fields={{ module, id: it.id, op: "delete" }} variant="ghost" confirm="Delete this item?" confirmLabel="Delete">Delete</ActionButton>
                      </div>
                    )}
                    {canEdit && (!published || canPublish) ? (
                      <ActionForm action={saveModuleItem} className="space-y-3">
                        <input type="hidden" name="module" value={module} />
                        <input type="hidden" name="id" value={it.id} />
                        {fields(it)}
                        {buttons(published)}
                      </ActionForm>
                    ) : (
                      <p className="text-sm text-ink-500">{published ? "Published items can only be changed by publishers." : "You can view this item."}</p>
                    )}
                  </div>
                </details>
              );
            })
          ) : (
            <EmptyState title={empty} body="Add the first one with the form." />
          )}
        </div>
        {canEdit && (
          <Card className="h-fit">
            <CardHeader title="Add new" description="Saved as a draft unless you publish it. Drag order with Move up / Move down." />
            <ActionForm action={saveModuleItem} className="space-y-3 p-5" onSuccessReset>
              <input type="hidden" name="module" value={module} />
              {fields()}
              {buttons(false)}
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
