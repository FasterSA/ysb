import { awards, env } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, Table, Tabs, Td, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { awardProgrammeStatus, computeResults, deleteAwardCategory, nominationStatus, publishResults, saveAwardCategory, saveAwardProgramme } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

const NEXT: Record<string, string[]> = { SUBMITTED: ["ELIGIBILITY_CHECK", "ELIGIBLE", "INELIGIBLE"], ELIGIBILITY_CHECK: ["ELIGIBLE", "INELIGIBLE"], ELIGIBLE: ["INELIGIBLE"], UNDER_JURY_REVIEW: ["SHORTLISTED", "NOT_SELECTED"], SHORTLISTED: ["FINALIST", "NOT_SELECTED"], FINALIST: ["WINNER", "NOT_SELECTED"] };
const d = (x?: Date) => (x ? x.toISOString().slice(0, 10) : "");

export const metadata = { title: "Awards" };
export default async function Awards({ searchParams }: { searchParams: Promise<{ p?: string; tab?: string; status?: string }> }) {
  const actor = await requireAdmin("awards.manage");
  const sp = await searchParams;
  const progs = await awards.adminAwards(actor);
  const p = progs.find((x) => x.id === sp.p) ?? progs[0];
  const tab = sp.tab ?? "nominations";
  const noms = p ? await awards.adminNominations(actor, { programmeId: p.id, status: sp.status }) : [];
  return (
    <>
      <PageTitle title="Awards" description="Programmes, categories, eligibility, nominations and results." actions={progs.length > 1 ? <form className="flex gap-2"><select name="p" defaultValue={p?.id} className="h-9 rounded-md border border-ink-300 px-2 text-sm">{progs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select><button className="h-9 rounded-md border border-ink-300 px-3 text-sm">Open</button></form> : undefined} />
      {!p ? <EmptyState title="No award programmes yet" /> : (
        <>
          <Card className="mb-6">
            <CardHeader title={p.title} description={`Nominations ${fmtDate(p.nominationsOpenAt)} – ${fmtDate(p.nominationsCloseAt)}${p.resultsPublishedAt ? ` · results published ${fmtDate(p.resultsPublishedAt)}` : ""}`} action={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={p.status} />
                {p.status !== "PUBLISHED" ? <ActionButton action={awardProgrammeStatus} fields={{ id: p.id, status: "PUBLISHED" }} variant="primary">Publish programme</ActionButton> : <ActionButton action={awardProgrammeStatus} fields={{ id: p.id, status: "DRAFT" }}>Unpublish</ActionButton>}
                <ActionButton action={computeResults} fields={{ id: p.id }}>Compute scores</ActionButton>
                {actor.permissions.has("awards.publish") && !p.resultsPublishedAt && <ActionButton action={publishResults} fields={{ id: p.id }} variant="navy" confirm="Publish results? Winners and finalists are announced publicly and notified." confirmLabel="Publish results">Publish results</ActionButton>}
              </div>
            } />
          </Card>
          <Tabs current={tab} tabs={[{ key: "nominations", label: "Nominations", count: noms.length, href: `?p=${p.id}&tab=nominations` }, { key: "categories", label: "Categories", count: p.categories.length, href: `?p=${p.id}&tab=categories` }, { key: "settings", label: "Programme settings", href: `?p=${p.id}&tab=settings` }, { key: "new", label: "New programme", href: `?p=${p.id}&tab=new` }]} />
          {tab === "nominations" && (
            <Card>
              <Table head={["Venture", "Category", "Nominator", "Verification", "Jury", "Score", "Status", "Move to"]} minWidth={1200}>
                {noms.map((n) => (
                  <tr key={n.id}>
                    <Td><a href={`${env.appUrl}/startups/${n.business.slug}`} target="_blank" className="font-medium hover:text-brand-800">{n.business.name}</a><details className="mt-1 text-xs text-ink-500"><summary className="cursor-pointer">Statement</summary><p className="mt-1 max-w-md whitespace-pre-line">{n.statement}</p><p className="mt-1">Traction: {n.traction}</p></details></Td>
                    <Td className="text-xs">{n.category.name}</Td>
                    <Td className="text-xs">{n.nominator.profile?.fullName}</Td>
                    <Td><StatusBadge status={n.business.verificationStatus} /></Td>
                    <Td className="text-xs">{n.assignments.map((a) => <div key={a.id}>{a.juryMember.user.profile?.fullName}: {a.hasConflict ? "conflict" : a.score?.lockedAt ? `${a.score.total} 🔒` : a.score ? "draft" : "—"}</div>)}</Td>
                    <Td className="tabular-nums">{n.finalScore ?? "—"}</Td>
                    <Td><StatusBadge status={n.status} /></Td>
                    <Td>
                      {NEXT[n.status] && (
                        <ActionForm action={nominationStatus} className="flex items-end gap-1">
                          <input type="hidden" name="id" value={n.id} />
                          <FSelect name="status" label="Status" options={NEXT[n.status].map((s) => ({ value: s, label: s.replace(/_/g, " ").toLowerCase() }))} className="w-36" />
                          <FInput name="note" label="Note" className="w-32" />
                          <Submit size="sm" variant="outline">Apply</Submit>
                        </ActionForm>
                      )}
                      {n.status === "ELIGIBLE" && <p className="mt-1 text-xs text-ink-500">Assign jury in Jury.</p>}
                    </Td>
                  </tr>
                ))}
              </Table>
              {!noms.length && <p className="p-5 text-sm text-ink-500">No nominations yet.</p>}
            </Card>
          )}
          {tab === "categories" && (
            <div className="space-y-3">
              {p.categories.map((c) => (
                <Card key={c.id} className="p-4">
                  <ActionForm action={saveAwardCategory} className="grid gap-3 md:grid-cols-[1fr_2fr_120px_auto_auto] md:items-end">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="programmeId" value={p.id} />
                    <FInput name="name" label="Name" defaultValue={c.name} />
                    <FInput name="description" label="Description" defaultValue={c.description} />
                    <FInput name="maxAgeYears" label="Max age" type="number" defaultValue={c.maxAgeYears ?? 35} />
                    <Submit size="sm" variant="outline">Save</Submit>
                    <Badge>{c._count.nominations} nominations</Badge>
                  </ActionForm>
                  {!c._count.nominations && <ActionButton action={deleteAwardCategory} fields={{ id: c.id }} variant="ghost" className="mt-2" confirm={`Delete ${c.name}?`} confirmLabel="Delete">Delete category</ActionButton>}
                </Card>
              ))}
              <Card className="p-4">
                <ActionForm action={saveAwardCategory} className="grid gap-3 md:grid-cols-[1fr_2fr_120px_auto] md:items-end" onSuccessReset>
                  <input type="hidden" name="programmeId" value={p.id} />
                  <FInput name="name" label="New category" required />
                  <FInput name="description" label="Description" required />
                  <FInput name="maxAgeYears" label="Max age" type="number" defaultValue={35} />
                  <Submit size="sm">Add category</Submit>
                </ActionForm>
              </Card>
            </div>
          )}
          {(tab === "settings" || tab === "new") && (
            <Card className="p-5">
              <ActionForm action={saveAwardProgramme} className="grid gap-3 md:grid-cols-2">
                {tab === "settings" && <input type="hidden" name="id" value={p.id} />}
                <FInput name="title" label="Title" required defaultValue={tab === "settings" ? p.title : ""} />
                <FInput name="year" label="Year" type="number" required defaultValue={tab === "settings" ? p.year : new Date().getFullYear() + 1} />
                <FInput name="nominationsOpenAt" label="Nominations open" type="date" required defaultValue={tab === "settings" ? d(p.nominationsOpenAt) : ""} />
                <FInput name="nominationsCloseAt" label="Nominations close (deadline)" type="date" required defaultValue={tab === "settings" ? d(p.nominationsCloseAt) : ""} />
                <FTextarea name="summary" label="Summary" required defaultValue={tab === "settings" ? p.summary : ""} className="md:col-span-2" />
                <FTextarea name="eligibility" label="Eligibility requirements" required defaultValue={tab === "settings" ? p.eligibility : ""} className="md:col-span-2" />
                <Submit size="sm">{tab === "settings" ? "Save programme" : "Create programme"}</Submit>
              </ActionForm>
            </Card>
          )}
        </>
      )}
    </>
  );
}
