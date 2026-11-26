import Link from "next/link";
import { prisma } from "@ysb/db";
import { members } from "@ysb/core";
import { ButtonLink, Card, PageTitle, Pagination, StatusBadge, Table, Td, fmtDate } from "@ysb/ui";
import { AdminFilters, qs } from "@/lib/filters";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Members" };
export default async function Members({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdmin("members.view");
  const sp = await searchParams;
  const [r, roles] = await Promise.all([members.adminListMembers(actor, sp), prisma.role.findMany({ orderBy: { name: "asc" } })]);
  return (
    <>
      <PageTitle title="Members" description={`${r.total} members`} actions={actor.permissions.has("reports.export") ? <ButtonLink href="/export/members" variant="outline" size="sm" prefetch={false}>Export CSV</ButtonLink> : undefined} />
      <AdminFilters action="/members" values={sp} fields={[{ name: "q", placeholder: "Name or email" }, { name: "role", label: "Role", options: roles.map((x) => ({ value: x.key, label: x.name })) }, { name: "status", label: "Status", options: ["ACTIVE", "PENDING_EMAIL", "SUSPENDED", "DEACTIVATED"].map((v) => ({ value: v, label: v })) }]} />
      <Card>
        <Table head={["Member", "Roles", "District", "Status", "Verification", "Joined", "Last login"]} minWidth={900}>
          {r.items.map((u) => (
            <tr key={u.id}>
              <Td>
                <Link href={`/members/${u.id}`} className="font-medium hover:text-brand-800">{u.profile?.fullName ?? u.email}</Link>
                <p className="text-xs text-ink-500">{u.email}{u.profile?.isMinor && <span className="ml-1 text-amber-700">· under 18</span>}</p>
              </Td>
              <Td className="max-w-56 text-xs text-ink-500">{u.roles.map((x) => x.role.name).join(", ") || "—"}</Td>
              <Td className="text-ink-500">{u.profile?.district?.name ?? "—"}</Td>
              <Td><StatusBadge status={u.status} /></Td>
              <Td><StatusBadge status={u.profile?.verificationStatus ?? "NOT_SUBMITTED"} /></Td>
              <Td className="text-ink-500">{fmtDate(u.createdAt)}</Td>
              <Td className="text-ink-500">{fmtDate(u.lastLoginAt)}</Td>
            </tr>
          ))}
        </Table>
      </Card>
      <Pagination page={r.page} pages={r.pages} href={(p) => qs(sp, { page: p })} />
    </>
  );
}
