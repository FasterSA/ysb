import { prisma } from "@ysb/db";
import { business, env } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, Pagination, StatusBadge, Table, Td, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, Submit } from "@/components/form";
import { businessFlag, saveCategory } from "@/app/actions/admin";
import { AdminFilters, qs } from "@/lib/filters";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Startups" };
export default async function Startups({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdmin("verification.view");
  const sp = await searchParams;
  const [r, cats] = await Promise.all([business.adminListBusinesses(actor, sp), prisma.businessCategory.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { businesses: true } } } })]);
  const manage = actor.permissions.has("business.manage");
  return (
    <>
      <PageTitle title="Startups & businesses" description={`${r.total} listings`} />
      <AdminFilters action="/startups" values={sp} fields={[{ name: "q", placeholder: "Business name" }, { name: "status", label: "Verification", options: ["PENDING", "MORE_INFO", "VERIFIED", "REJECTED", "NOT_SUBMITTED"].map((v) => ({ value: v, label: v })) }]} />
      <Card>
        <Table head={["Business", "Owner", "Category", "District", "Verification", "Flags", "Actions"]} minWidth={1000}>
          {r.items.map((b) => (
            <tr key={b.id}>
              <Td>
                <a href={`${env.appUrl}/startups/${b.slug}`} target="_blank" className="font-medium hover:text-brand-800">{b.name}</a>
                <p className="text-xs text-ink-500">Created {fmtDate(b.createdAt)}</p>
              </Td>
              <Td className="text-xs">{b.owner.profile?.fullName}<br /><span className="text-ink-500">{b.owner.email}</span></Td>
              <Td className="text-ink-500">{b.category.name}</Td>
              <Td className="text-ink-500">{b.district?.name}</Td>
              <Td><StatusBadge status={b.verificationStatus} /></Td>
              <Td className="space-x-1">{b.featured && <Badge tone="green">Featured</Badge>}{b.suspendedAt && <Badge tone="red">Suspended</Badge>}</Td>
              <Td>
                {manage && (
                  <div className="flex flex-wrap gap-1">
                    <ActionButton action={businessFlag} fields={{ id: b.id, flag: "featured", on: b.featured ? "0" : "1" }}>{b.featured ? "Unfeature" : "Feature"}</ActionButton>
                    <ActionButton action={businessFlag} fields={{ id: b.id, flag: "suspended", on: b.suspendedAt ? "0" : "1", reason: "Policy review" }} variant="ghost" confirm={b.suspendedAt ? "Restore this listing?" : "Suspend this listing? The owner is notified."} confirmLabel={b.suspendedAt ? "Restore" : "Suspend"}>{b.suspendedAt ? "Restore" : "Suspend"}</ActionButton>
                    <ActionButton action={businessFlag} fields={{ id: b.id, flag: "removed", on: "1", reason: "Removed by moderator" }} variant="ghost" confirm={`Remove “${b.name}” from the directory?`} confirmLabel="Remove">Remove</ActionButton>
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
      <Pagination page={r.page} pages={r.pages} href={(p) => qs(sp, { page: p })} />
      {manage && (
        <Card className="mt-6">
          <CardHeader title="Business categories" />
          <ul className="grid gap-px bg-ink-100 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c) => (
              <li key={c.id} className="bg-white px-4 py-2">
                <ActionForm action={saveCategory} className="flex items-end gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="active" value={c.active ? "1" : "0"} />
                  <FInput name="name" label={`${c._count.businesses} businesses`} defaultValue={c.name} className="flex-1" />
                  <Submit size="sm" variant="outline">Save</Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
          <ActionForm action={saveCategory} className="flex items-end gap-2 border-t border-ink-100 p-4" onSuccessReset>
            <FInput name="name" label="New category" required />
            <Submit size="md">Add category</Submit>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
