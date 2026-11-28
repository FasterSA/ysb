import { prisma } from "@ysb/db";
import { Card, CardHeader, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { deleteTeam, saveProgrammeContent, saveTeam } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

const GROUPS = [{ value: "TEAM", label: "Our team" }, { value: "ADVISORY", label: "Advisory council" }, { value: "GOVERNANCE", label: "Governance" }];
export const metadata = { title: "Team & programmes" };
export default async function Team() {
  await requireAdmin("content.view");
  const [team, media, progs] = await Promise.all([prisma.teamMember.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] }), prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } }), prisma.programme.findMany({ orderBy: { sortOrder: "asc" } })]);
  const mediaOpts = media.map((m) => ({ value: m.key, label: m.alt || m.fileName }));
  return (
    <>
      <PageTitle title="Team, advisory council & programmes" />
      <Card className="mb-6">
        <CardHeader title="People" description="Shown on About YSB via Team listing sections." />
        <ul className="divide-y divide-ink-100">
          {team.map((t) => (
            <li key={t.id} className="flex flex-wrap items-end gap-2 px-5 py-3">
              <ActionForm action={saveTeam} className="grid flex-1 items-end gap-2 md:grid-cols-[140px_1fr_1fr_1fr_1fr_auto_auto]">
                <input type="hidden" name="id" value={t.id} />
                <FSelect name="group" label="Group" options={GROUPS} defaultValue={t.group} />
                <FInput name="name" label="Name" defaultValue={t.name} />
                <FInput name="role" label="Role" defaultValue={t.role} />
                <FSelect name="photoKey" label="Photo" placeholder="None" options={mediaOpts} defaultValue={t.photoKey ?? ""} />
                <FInput name="linkedin" label="LinkedIn" defaultValue={t.linkedin ?? ""} />
                <FCheckbox name="visible" label="Visible" defaultChecked={t.visible} className="pb-2" />
                <Submit size="sm" variant="outline">Save</Submit>
                <FTextarea name="bio" label="Bio" rows={1} defaultValue={t.bio ?? ""} className="md:col-span-7" />
              </ActionForm>
              <ActionButton action={deleteTeam} fields={{ id: t.id }} variant="ghost" confirm={`Remove ${t.name}?`} confirmLabel="Remove">Remove</ActionButton>
            </li>
          ))}
        </ul>
        <ActionForm action={saveTeam} className="grid items-end gap-2 border-t border-ink-100 bg-ink-50 p-4 md:grid-cols-5" onSuccessReset>
          <input type="hidden" name="visible" value="on" />
          <FSelect name="group" label="Group" options={GROUPS} />
          <FInput name="name" label="Name" required />
          <FInput name="role" label="Role" required />
          <FSelect name="photoKey" label="Photo" placeholder="None" options={mediaOpts} />
          <Submit size="md">Add person</Submit>
        </ActionForm>
      </Card>
      <Card>
        <CardHeader title="Programmes" description="Shown on the Programmes page." />
        <ul className="divide-y divide-ink-100">
          {[...progs, null].map((p, i) => (
            <li key={p?.id ?? "new"} className={`px-5 py-3 ${p ? "" : "bg-ink-50"}`}>
              <ActionForm action={saveProgrammeContent} className="grid items-end gap-2 md:grid-cols-[1fr_2fr_1fr_1fr_120px_auto]" onSuccessReset={!p}>
                {p && <input type="hidden" name="id" value={p.id} />}
                <FInput name="title" label={p ? "Title" : "New programme"} defaultValue={p?.title} required />
                <FInput name="summary" label="Summary" defaultValue={p?.summary} required />
                <FInput name="ctaLabel" label="Button label" defaultValue={p?.ctaLabel ?? ""} />
                <FInput name="ctaHref" label="Button link" defaultValue={p?.ctaHref ?? ""} />
                <FSelect name="status" label="Status" options={[{ value: "PUBLISHED", label: "Published" }, { value: "DRAFT", label: "Draft" }]} defaultValue={p?.status ?? "PUBLISHED"} />
                <div className="flex items-center gap-2"><Submit size="sm" variant="outline">{p ? "Save" : "Add"}</Submit>{p && <StatusBadge status={p.status} />}</div>
              </ActionForm>
              <span className="sr-only">{i}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
