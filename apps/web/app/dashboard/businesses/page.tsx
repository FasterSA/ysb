import Link from "next/link";
import { business, STAGE_LABEL } from "@ysb/core";
import { Badge, ButtonLink, Card, EmptyState, PageTitle, StatusBadge, Table, Td } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function Businesses() {
  const actor = await requireActor();
  const list = await business.myBusinesses(actor);
  return (
    <>
      <PageTitle title="My businesses" description="One founder account can manage several ventures. Each needs separate verification." actions={<ButtonLink href="/dashboard/businesses/new">Add business</ButtonLink>} />
      {list.length ? (
        <Card>
          <Table head={["Business", "Category", "Stage", "Verification", ""]}>
            {list.map((b) => (
              <tr key={b.id}>
                <Td>
                  <Link href={`/dashboard/businesses/${b.id}`} className="font-medium hover:text-brand-800">
                    {b.name}
                  </Link>
                  {b.ownerId !== actor.id && <Badge className="ml-2">Team member</Badge>}
                </Td>
                <Td className="text-ink-500">{b.category.name}</Td>
                <Td className="text-ink-500">{STAGE_LABEL[b.stage]}</Td>
                <Td>
                  <StatusBadge status={b.verificationStatus} />
                </Td>
                <Td className="text-right">
                  <Link href={`/startups/${b.slug}`} className="text-sm text-brand-700">
                    Public page
                  </Link>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="No businesses yet" body="Register a venture you own or co-founded." action={<ButtonLink href="/dashboard/businesses/new">Add a business</ButtonLink>} />
      )}
    </>
  );
}
