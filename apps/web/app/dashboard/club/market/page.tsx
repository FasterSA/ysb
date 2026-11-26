import { campus } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, Table, Td, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { createMarketAction, saleAction, stallApplyAction, stallDecisionAction, winnersAction } from "@/app/actions/member";
import { clubCtx } from "@/lib/club";
import { requireActor } from "@/lib/session";

export default async function Market() {
  const actor = await requireActor();
  const d = await clubCtx(actor);
  if (!d) return <EmptyState title="Join a campus club to take part in Startup Markets" />;
  const summaries = await Promise.all(d.club.markets.map((m) => campus.marketSummary(m.id)));
  return (
    <>
      <PageTitle title="Startup Market" description="Applications, approvals, schedules, sales and winners." />
      {d.canManage && (
        <Card className="mb-6">
          <CardHeader title="Create a Startup Market" />
          <ActionForm action={createMarketAction} className="grid gap-4 p-5 md:grid-cols-5 md:items-end" onSuccessReset>
            <input type="hidden" name="clubId" value={d.club.id} />
            <FInput name="title" label="Title" required className="md:col-span-2" defaultValue={`${d.club.name} Startup Market`} />
            <FInput name="venue" label="Venue" required />
            <FInput name="date" label="Date" type="date" required />
            <FInput name="capacity" label="Stalls" type="number" min={1} defaultValue={20} required />
            <Submit className="md:col-span-5 md:justify-self-start">Create market</Submit>
          </ActionForm>
        </Card>
      )}
      {!d.club.markets.length && <EmptyState title="No Startup Markets yet" />}
      <div className="space-y-6">
        {d.club.markets.map((m, idx) => {
          const s = summaries[idx];
          const mine = m.stalls.find((x) => x.applicantId === actor.id);
          const approved = m.stalls.filter((x) => x.status === "APPROVED");
          return (
            <Card key={m.id}>
              <CardHeader title={m.title} description={`${fmtDate(m.date)} · ${m.venue} · ${s.approved}/${m.capacity} stalls · ${s.attended} attended · total sales ৳${s.totalSales.toLocaleString("en-IN")}`} action={<Badge tone={m.status === "completed" ? "green" : "blue"}>{m.status}</Badge>} />
              {m.winnersNote && <p className="border-b border-ink-100 px-5 py-3 text-sm">🏆 {m.winnersNote}</p>}
              <Table head={["Venture", "Products", "Status", "Sales (৳)", "Rank", ""]} minWidth={820}>
                {m.stalls.map((st) => (
                  <tr key={st.id}>
                    <Td className="font-medium">
                      {st.ventureName}
                      {st.stallNumber && <span className="ml-1 text-xs text-ink-500">#{st.stallNumber}</span>}
                    </Td>
                    <Td className="max-w-xs text-ink-500">{st.products}</Td>
                    <Td>
                      <StatusBadge status={st.status} />
                    </Td>
                    <Td className="tabular-nums">{st.sales.reduce((a, x) => a + x.amountBdt, 0).toLocaleString("en-IN")}</Td>
                    <Td>{st.rank ? ["🥇", "🥈", "🥉"][st.rank - 1] : ""}</Td>
                    <Td>
                      {d.canManage && st.status === "PENDING" && (
                        <ActionForm action={stallDecisionAction} className="flex items-end gap-2">
                          <input type="hidden" name="id" value={st.id} />
                          <input type="hidden" name="decision" value="APPROVED" />
                          <FInput name="stallNumber" label="Stall #" className="w-20" />
                          <Submit size="sm">Approve</Submit>
                        </ActionForm>
                      )}
                      {d.canManage && st.status === "PENDING" && <ActionButton action={stallDecisionAction} fields={{ id: st.id, decision: "REJECTED" }} variant="ghost">Decline</ActionButton>}
                      {st.status === "APPROVED" && m.status !== "completed" && (d.canManage || st.applicantId === actor.id) && (
                        <ActionForm action={saleAction} className="flex items-end gap-2">
                          <input type="hidden" name="stallId" value={st.id} />
                          <FInput name="amountBdt" label="Sale ৳" type="number" min={0} className="w-24" required />
                          <FInput name="itemsSold" label="Items" type="number" min={0} className="w-20" />
                          <Submit size="sm" variant="outline">Record</Submit>
                        </ActionForm>
                      )}
                    </Td>
                  </tr>
                ))}
                {!m.stalls.length && (
                  <tr>
                    <Td colSpan={6} className="text-center text-ink-500">No stall applications yet.</Td>
                  </tr>
                )}
              </Table>
              {m.status === "open" && !mine && d.myMembership?.status === "APPROVED" && (
                <ActionForm action={stallApplyAction} className="grid gap-3 border-t border-ink-100 p-5 md:grid-cols-[1fr_2fr_auto] md:items-end">
                  <input type="hidden" name="marketId" value={m.id} />
                  <FInput name="ventureName" label="Venture name" required />
                  <FInput name="products" label="What will you sell?" required />
                  <Submit variant="outline">Apply for a stall</Submit>
                </ActionForm>
              )}
              {d.canManage && m.status !== "completed" && approved.length > 0 && (
                <ActionForm action={winnersAction} className="grid gap-3 border-t border-ink-100 p-5 md:grid-cols-4 md:items-end">
                  <input type="hidden" name="id" value={m.id} />
                  {["first", "second", "third"].map((k, i) => (
                    <FSelect key={k} name={k} label={["1st place", "2nd place", "3rd place"][i]} placeholder="—" options={approved.map((x) => ({ value: x.id, label: x.ventureName }))} />
                  ))}
                  <FTextarea name="note" label="Winners announcement" rows={1} className="md:col-span-3" />
                  <Submit>Close market & announce winners</Submit>
                </ActionForm>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
