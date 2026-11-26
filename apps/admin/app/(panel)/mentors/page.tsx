import { mentorship, STAGE_LABEL } from "@ysb/core";
import { Badge, Card, PageTitle, Stat, StatusBadge, Table, Tabs, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { decideInvestor, decideMentor, featureMentor } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Mentors & investors" };
export default async function Mentors({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await requireAdmin("mentors.manage");
  const tab = (await searchParams).tab ?? "mentors";
  const d = await mentorship.adminMentors(actor);
  const count = (s: string) => d.requests.find((r) => r.status === s)?._count ?? 0;
  return (
    <>
      <PageTitle title="Mentors & investors" description="Approve mentors and investors, and monitor requests and sessions." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Pending requests" value={count("PENDING")} />
        <Stat label="Accepted" value={count("ACCEPTED")} />
        <Stat label="Declined" value={count("DECLINED")} />
        <Stat label="Pending mentor applications" value={d.mentors.filter((m) => m.approvalStatus === "PENDING").length} />
      </div>
      <Tabs current={tab} tabs={[{ key: "mentors", label: "Mentors", count: d.mentors.length, href: "?tab=mentors" }, { key: "investors", label: "Investors", count: d.investors.length, href: "?tab=investors" }, { key: "sessions", label: "Sessions", href: "?tab=sessions" }]} />
      {tab === "mentors" && (
        <Card>
          <Table head={["Mentor", "Expertise", "Stages", "Availability", "Requests", "Status", ""]} minWidth={1000}>
            {d.mentors.map((m) => (
              <tr key={m.id}>
                <Td className="font-medium">{m.user.profile?.fullName}<p className="text-xs text-ink-500">{m.title}{m.organisation ? `, ${m.organisation}` : ""} · {m.user.email}</p></Td>
                <Td className="max-w-56 text-xs">{m.expertise.join(", ")}</Td>
                <Td className="text-xs text-ink-500">{m.preferredStages.map((s) => STAGE_LABEL[s]).join(", ")}</Td>
                <Td>{m.availability}</Td>
                <Td className="tabular-nums">{m._count.requests}</Td>
                <Td><StatusBadge status={m.approvalStatus} />{m.featured && <Badge tone="green" className="ml-1">Featured</Badge>}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {m.approvalStatus !== "APPROVED" && <ActionButton action={decideMentor} fields={{ id: m.id, decision: "APPROVED" }} variant="primary">Approve</ActionButton>}
                    {m.approvalStatus === "PENDING" && <ActionButton action={decideMentor} fields={{ id: m.id, decision: "REJECTED" }}>Reject</ActionButton>}
                    {m.approvalStatus === "APPROVED" && <ActionButton action={featureMentor} fields={{ id: m.id, on: m.featured ? "0" : "1" }} variant="ghost">{m.featured ? "Unfeature" : "Feature"}</ActionButton>}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {tab === "investors" && (
        <Card>
          <Table head={["Investor", "Type", "Sectors", "Introductions", "Status", ""]} minWidth={900}>
            {d.investors.map((i) => (
              <tr key={i.id}>
                <Td className="font-medium">{i.user.profile?.fullName}<p className="text-xs text-ink-500">{i.firmName} · {i.user.email}</p></Td>
                <Td>{i.investorType}</Td>
                <Td className="text-xs">{i.sectors.join(", ")}</Td>
                <Td className="tabular-nums">{i._count.introductions}</Td>
                <Td><StatusBadge status={i.approvalStatus} /></Td>
                <Td>{i.approvalStatus === "PENDING" && <div className="flex gap-1"><ActionButton action={decideInvestor} fields={{ id: i.id, decision: "APPROVED" }} variant="primary">Approve</ActionButton><ActionButton action={decideInvestor} fields={{ id: i.id, decision: "REJECTED" }}>Reject</ActionButton></div>}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {tab === "sessions" && (
        <Card>
          <Table head={["When", "Mentor", "Founder", "Channel", "Status", "Rating"]}>
            {d.sessions.map((s) => (
              <tr key={s.id}><Td>{fmtDateTime(s.scheduledAt)}</Td><Td>{s.request.mentor.user.profile?.fullName}</Td><Td>{s.request.mentee.profile?.fullName}</Td><Td className="text-ink-500">{s.channel}</Td><Td><StatusBadge status={s.status} /></Td><Td>{s.rating ? `${s.rating}/5` : "—"}</Td></tr>
            ))}
          </Table>
          {!d.sessions.length && <p className="p-5 text-sm text-ink-500">No sessions yet.</p>}
        </Card>
      )}
    </>
  );
}
