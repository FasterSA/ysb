import { members } from "@ysb/core";
import { ButtonLink, Card, PageTitle, Pagination, Table, Td, fmtDateTime } from "@ysb/ui";
import { AdminFilters, qs } from "@/lib/filters";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Audit log" };
export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdmin("audit.view");
  const sp = await searchParams;
  const r = await members.auditLog(actor, sp);
  return (
    <>
      <PageTitle title="Audit log" description="Append-only record of logins, failed logins, content updates, member status and role changes, verification and award decisions, and exports. Entries can't be edited or deleted (enforced in the database)." actions={actor.permissions.has("reports.export") ? <ButtonLink href="/export/audit" variant="outline" size="sm" prefetch={false}>Export CSV</ButtonLink> : undefined} />
      <AdminFilters action="/audit" values={sp} fields={[{ name: "q", placeholder: "Search action, summary, actor" }, { name: "action", label: "Area", options: ["auth", "content", "members", "roles", "verification", "business", "campus", "events", "awards", "mentors", "moderation", "safeguarding", "settings", "export"].map((v) => ({ value: v, label: v })) }]} />
      <Card>
        <Table head={["Time", "Actor", "Action", "Summary", "IP"]} minWidth={900}>
          {r.items.map((e) => (
            <tr key={e.id}><Td className="whitespace-nowrap text-ink-500 tabular-nums">{fmtDateTime(e.createdAt)}</Td><Td className="text-xs">{e.actorEmail ?? "system"}</Td><Td className="font-mono text-xs">{e.action}</Td><Td>{e.summary}</Td><Td className="text-xs text-ink-500">{e.ip}</Td></tr>
          ))}
        </Table>
      </Card>
      <Pagination page={r.page} pages={r.pages} href={(p) => qs(sp, { page: p })} />
    </>
  );
}
