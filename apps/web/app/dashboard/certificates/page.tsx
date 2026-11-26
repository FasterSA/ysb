import Link from "next/link";
import { events } from "@ysb/core";
import { Card, EmptyState, PageTitle, Table, Td, fmtDate } from "@ysb/ui";
import { requireActor } from "@/lib/session";

export default async function Certificates() {
  const actor = await requireActor();
  const list = await events.myCertificates(actor);
  return (
    <>
      <PageTitle title="Certificates" description="Participation, course and award certificates. Each has a public verification link." />
      {list.length ? (
        <Card>
          <Table head={["Certificate", "Issued", "Code", ""]}>
            {list.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium">{c.title}</Td>
                <Td className="text-ink-500">{fmtDate(c.issuedAt)}</Td>
                <Td className="font-mono text-xs">{c.code}</Td>
                <Td className="text-right">
                  <Link href={`/api/v1/certificates/${c.code}/print`} target="_blank" className="mr-3 text-sm text-brand-700">Print / PDF</Link>
                  <Link href={`/certificates/${c.code}`} className="text-sm text-brand-700">Verify link</Link>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="No certificates yet" body="Attend events with certificates enabled or complete a course." />
      )}
    </>
  );
}
