import { cms } from "@ysb/core";
import { Chip } from "@/components/chip";
import { FCheckbox, FInput, FSelect, FTextarea } from "@/components/form";
import { ModulePage } from "@/components/module-page";
import { mediaOptions } from "@/components/cms-ui";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Testimonials" };
export default async function Testimonials() {
  const actor = await requireAdmin("content.view");
  const [items, media] = await Promise.all([cms.listModule(actor, "testimonial") as Promise<(Record<string, unknown> & { id: string; status: string })[]>, mediaOptions()]);
  const photos = media.filter((m) => m.isImage).map((m) => ({ value: m.key, label: m.name }));
  return (
    <ModulePage
      module="testimonial"
      title="Testimonials"
      description="Real quotes from members, mentors and partners. Only publish a testimonial when the person has agreed to it. Show them with a “Testimonials” section."
      items={items}
      actor={actor}
      empty="No testimonials yet"
      itemTitle={(i) => `${i.name}${i.organisation ? `, ${i.organisation}` : ""}`}
      itemMeta={(i) => (!i.consent ? <Chip>No consent recorded</Chip> : null)}
      fields={(i) => (
        <>
          <FTextarea name="quote" label="Quote" required rows={3} defaultValue={(i?.quote as string) ?? ""} maxLength={600} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FInput name="name" label="Name" required defaultValue={(i?.name as string) ?? ""} />
            <FInput name="role" label="Role" defaultValue={(i?.role as string) ?? ""} placeholder="e.g. Founder, KrishiLink" />
            <FInput name="organisation" label="Organisation" defaultValue={(i?.organisation as string) ?? ""} />
            <FSelect name="photoKey" label="Photo" placeholder="None" options={photos} defaultValue={(i?.photoKey as string) ?? ""} />
          </div>
          <FCheckbox name="consent" label="This person agreed to their words and name being published" defaultChecked={!!i?.consent} />
        </>
      )}
    />
  );
}
