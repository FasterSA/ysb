import { cms } from "@ysb/core";
import { Chip } from "@/components/chip";
import { FInput, FTextarea } from "@/components/form";
import { ModulePage } from "@/components/module-page";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "FAQs" };
export default async function Faqs() {
  const actor = await requireAdmin("content.view");
  const items = (await cms.listModule(actor, "faq")) as (Record<string, unknown> & { id: string; status: string })[];
  return (
    <ModulePage
      module="faq"
      title="FAQs"
      description="Questions and answers. Show them on any page with a “Questions & answers” section set to use the FAQs module, optionally filtered by category."
      items={items}
      actor={actor}
      empty="No FAQs yet"
      itemTitle={(i) => String(i.question)}
      itemMeta={(i) => <Chip>{String(i.category)}</Chip>}
      fields={(i) => (
        <>
          <FInput name="question" label="Question" required defaultValue={(i?.question as string) ?? ""} maxLength={300} />
          <FTextarea name="answer" label="Answer" required rows={4} defaultValue={(i?.answer as string) ?? ""} hint="Markdown links and lists work here." />
          <FInput name="category" label="Category" defaultValue={(i?.category as string) ?? "General"} hint="e.g. Membership, Campus clubs, Awards" />
        </>
      )}
    />
  );
}
