import { content } from "@ysb/core";
import { Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, Submit } from "@/components/form";
import { navOp, saveNav } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Navigation" };

type Item = Awaited<ReturnType<typeof content.adminMenus>>[number]["items"][number];

export default async function Navigation() {
  const actor = await requireAdmin("content.view");
  const menus = await content.adminMenus(actor);
  return (
    <>
      <PageTitle title="Navigation menus" description="Header and footer links on the public website. In the main navigation, a top-level link with dropdown links opens as a menu; its own link becomes the “overview” entry." />
      <div className="space-y-6">
        {menus.map((m) => {
          const top = m.items.filter((i) => !i.parentId);
          const childrenOf = (id: string) => m.items.filter((i) => i.parentId === id);
          const parentOptions = [{ value: "", label: "Top level" }, ...top.map((t) => ({ value: t.id, label: `Under “${t.label}”` }))];
          const row = (it: Item, nested: boolean) => (
            <li key={it.id} className={`flex flex-wrap items-end gap-2 px-5 py-2 ${nested ? "bg-ink-50/60 pl-10" : ""}`}>
              <ActionForm action={saveNav} className="grid flex-1 items-end gap-2 md:grid-cols-[1fr_1fr_1.2fr_1.3fr_1fr_auto_auto_auto]">
                <input type="hidden" name="id" value={it.id} />
                <input type="hidden" name="menuId" value={m.id} />
                <FInput name="label" label={nested ? "↳ Label" : "Label"} defaultValue={it.label} />
                <FInput name="labelBn" label="Bangla label" defaultValue={it.labelBn ?? ""} />
                <FInput name="href" label="Link" defaultValue={it.href} />
                <FInput name="description" label="Description" defaultValue={it.description ?? ""} />
                <FSelect name="parentId" label="Position" defaultValue={it.parentId ?? ""} options={parentOptions.filter((o) => o.value !== it.id)} />
                <FCheckbox name="openInNewTab" label="New tab" defaultChecked={it.openInNewTab} className="pb-2" />
                <FCheckbox name="visible" label="Visible" defaultChecked={it.visible} className="pb-2" />
                <Submit size="sm" variant="outline">
                  Save
                </Submit>
              </ActionForm>
              <div className="flex gap-1 pb-1">
                <ActionButton action={navOp} fields={{ id: it.id, op: "up" }} variant="ghost">
                  ↑
                </ActionButton>
                <ActionButton action={navOp} fields={{ id: it.id, op: "down" }} variant="ghost">
                  ↓
                </ActionButton>
                <ActionButton action={navOp} fields={{ id: it.id, op: "delete" }} variant="ghost" confirm={childrenOf(it.id).length ? `Remove “${it.label}” and its ${childrenOf(it.id).length} dropdown links?` : `Remove “${it.label}”?`} confirmLabel="Remove">
                  ✕
                </ActionButton>
              </div>
            </li>
          );
          return (
            <Card key={m.id}>
              <CardHeader title={m.title} description={`Key: ${m.key}`} />
              <ul className="divide-y divide-ink-100">{top.flatMap((it) => [row(it, false), ...childrenOf(it.id).map((c) => row(c, true))])}</ul>
              <ActionForm action={saveNav} className="grid items-end gap-2 border-t border-ink-100 bg-ink-50 p-4 md:grid-cols-[1fr_1fr_1.2fr_1.5fr_1fr_auto]" onSuccessReset>
                <input type="hidden" name="menuId" value={m.id} />
                <input type="hidden" name="visible" value="on" />
                <FInput name="label" label="New link label" required />
                <FInput name="labelBn" label="Bangla label" />
                <FInput name="href" label="Link (/path or https://)" required />
                <FInput name="description" label="Description" />
                <FSelect name="parentId" label="Position" defaultValue="" options={parentOptions} />
                <Submit size="md">Add link</Submit>
              </ActionForm>
            </Card>
          );
        })}
      </div>
    </>
  );
}
