import { members } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, fmtDateTime } from "@ysb/ui";
import { ActionForm, FSelect, FTextarea, Submit } from "@/components/form";
import { updateInquiry } from "@/app/actions/admin";
import { AdminFilters } from "@/lib/filters";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Inquiries" };
const TYPES = ["GENERAL", "PARTNERSHIP", "CAMPUS_CLUB", "MEDIA", "MEMBER_SUPPORT", "SAFEGUARDING"];
export default async function Inquiries({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdmin("inquiries.handle");
  const sp = await searchParams;
  const list = await members.adminInquiries(actor, sp);
  return (
    <>
      <PageTitle title="Inquiries" description="Messages from the contact form." />
      <AdminFilters action="/inquiries" values={sp} fields={[{ name: "type", label: "Type", options: TYPES.map((t) => ({ value: t, label: t.replace("_", " ").toLowerCase() })) }, { name: "status", label: "Status", options: ["NEW", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((t) => ({ value: t, label: t })) }]} />
      {!list.length && <EmptyState title="No inquiries" />}
      <div className="space-y-4">
        {list.map((i) => (
          <Card key={i.id}>
            <CardHeader title={<><Badge tone={i.type === "SAFEGUARDING" ? "red" : "outline"} className="mr-2">{i.type.replace("_", " ").toLowerCase()}</Badge>{i.subject}</>} description={`${i.name} · ${i.email}${i.phone ? ` · ${i.phone}` : ""}${i.organisation ? ` · ${i.organisation}` : ""} · ${fmtDateTime(i.createdAt)}`} action={<StatusBadge status={i.status} />} />
            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <p className="text-sm whitespace-pre-line text-ink-700">{i.message}</p>
              <ActionForm action={updateInquiry} className="space-y-3">
                <input type="hidden" name="id" value={i.id} />
                <FSelect name="status" label="Status" options={["NEW", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((v) => ({ value: v, label: v.replace("_", " ").toLowerCase() }))} defaultValue={i.status} />
                <FTextarea name="note" label="Internal note" rows={2} defaultValue={i.internalNote ?? ""} />
                <div className="flex items-center gap-3">
                  <Submit size="sm">Save</Submit>
                  <a href={`mailto:${i.email}?subject=${encodeURIComponent("Re: " + i.subject)}`} className="text-sm text-brand-700">Reply by email</a>
                </div>
              </ActionForm>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
