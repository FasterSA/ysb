import { cms } from "@ysb/core";
import { Chip } from "@/components/chip";
import { FInput, FSelect, FTextarea } from "@/components/form";
import { ModulePage } from "@/components/module-page";
import { mediaOptions } from "@/components/cms-ui";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Partners" };
export default async function Partners() {
  const actor = await requireAdmin("content.view");
  const [items, media] = await Promise.all([cms.listModule(actor, "partner") as Promise<(Record<string, unknown> & { id: string; status: string })[]>, mediaOptions()]);
  const logos = media.filter((m) => m.isImage).map((m) => ({ value: m.key, label: m.name }));
  return (
    <ModulePage
      module="partner"
      title="Partner organisations"
      description="Institutional, corporate and development partners. Show them with a “Partners” section set to use the Partners module."
      items={items}
      actor={actor}
      empty="No partners yet"
      itemTitle={(i) => String(i.name)}
      itemMeta={(i) => <Chip>{String(i.category)}</Chip>}
      fields={(i) => (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <FInput name="name" label="Organisation name" required defaultValue={(i?.name as string) ?? ""} />
            <FInput name="category" label="Type" defaultValue={(i?.category as string) ?? "Partner"} hint="e.g. Strategic partner, Academic partner, Supporter" />
            <FSelect name="logoKey" label="Logo" placeholder="None (name only)" options={logos} defaultValue={(i?.logoKey as string) ?? ""} />
            <FInput name="website" label="Website" defaultValue={(i?.website as string) ?? ""} placeholder="https://…" />
          </div>
          <FTextarea name="description" label="Short description" rows={2} defaultValue={(i?.description as string) ?? ""} maxLength={400} />
        </>
      )}
    />
  );
}
