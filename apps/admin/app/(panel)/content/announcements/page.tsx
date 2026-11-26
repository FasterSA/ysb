import { prisma } from "@ysb/db";
import { Card, CardHeader, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect } from "@/components/form";
import { archiveAnnouncement, saveAnnouncement } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Announcements" };
export default async function Announcements() {
  await requireAdmin("content.view");
  const list = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <>
      <PageTitle title="Banners & announcements" description="The most recent published announcement appears as a banner across the public website." />
      <Card className="mb-6">
        <CardHeader title="New announcement" />
        <ActionForm action={saveAnnouncement} className="grid gap-3 p-5 md:grid-cols-2" onSuccessReset>
          <FInput name="message" label="Message" required className="md:col-span-2" />
          <FInput name="linkLabel" label="Link label" /><FInput name="linkHref" label="Link" />
          <FSelect name="tone" label="Style" options={[{ value: "info", label: "Navy (default)" }, { value: "success", label: "Green" }, { value: "warning", label: "Amber" }]} />
          <FCheckbox name="notifyMembers" label="Also send as an in-app notification to all members" className="self-end" />
          <div className="flex gap-2 md:col-span-2">
            <button name="publish" value="0" className="h-9 rounded-lg border border-ink-300 px-3 text-sm">Save draft</button>
            <button name="publish" value="1" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white">Publish</button>
          </div>
        </ActionForm>
      </Card>
      <Card>
        <ul className="divide-y divide-ink-100">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <span>{a.message} <span className="text-ink-500">· {fmtDate(a.createdAt)}</span></span>
              <span className="flex items-center gap-2"><StatusBadge status={a.status} />{a.status === "PUBLISHED" && <ActionButton action={archiveAnnouncement} fields={{ id: a.id }}>Unpublish</ActionButton>}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
