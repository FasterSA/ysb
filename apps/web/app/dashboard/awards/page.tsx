import { awards } from "@ysb/core";
import { Alert, ButtonLink, Card, EmptyState, PageTitle, StatusBadge, Table, Td, fmtDate } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { withdrawNominationAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function MyAwards({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const actor = await requireActor();
  const [list, p] = await Promise.all([awards.myNominations(actor), awards.currentProgramme()]);
  return (
    <>
      <PageTitle title="Awards" description={p ? `Your nominations for the ${p.title}.` : "Your nominations."} actions={p && awards.nominationsOpen(p) ? <ButtonLink href="/awards/nominate">New nomination</ButtonLink> : undefined} />
      {(await searchParams).submitted && <Alert tone="success" className="mb-6" title="Nomination submitted">Track its status here.</Alert>}
      {list.length ? (
        <Card>
          <Table head={["Business", "Category", "Programme", "Submitted", "Status", ""]}>
            {list.map((n) => (
              <tr key={n.id}>
                <Td className="font-medium">{n.business.name}</Td>
                <Td>{n.category.name}</Td>
                <Td className="text-ink-500">{n.category.programme.title}</Td>
                <Td className="text-ink-500">{fmtDate(n.createdAt)}</Td>
                <Td>
                  <StatusBadge status={n.status} />
                  {n.status === "INELIGIBLE" && n.eligibilityNote && <p className="mt-1 text-xs text-ink-500">{n.eligibilityNote}</p>}
                </Td>
                <Td>
                  {["SUBMITTED", "ELIGIBILITY_CHECK", "ELIGIBLE"].includes(n.status) && (
                    <ActionButton action={withdrawNominationAction} fields={{ id: n.id }} variant="ghost" confirm="Withdraw nomination? You can resubmit before the deadline." confirmLabel="Withdraw">
                      Withdraw
                    </ActionButton>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="No nominations yet" body={p ? `Nominations for ${p.year} are open until ${fmtDate(p.nominationsCloseAt)}.` : undefined} action={<ButtonLink href="/awards">About the awards</ButtonLink>} />
      )}
    </>
  );
}
