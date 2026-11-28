import Link from "next/link";
import { cms } from "@ysb/core";
import { Card, EmptyState, PageTitle, StatusBadge, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { workflow } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Review queue" };

const KIND = { page: "Page", news: "News", story: "Story" } as const;
const href = (kind: keyof typeof KIND, id: string) => (kind === "page" ? `/content/pages/${id}` : `/content/stories/${kind}/${id}`);

export default async function ReviewQueue() {
  const actor = await requireAdmin("content.view");
  const items = await cms.workflowQueue(actor);
  const canReview = actor.permissions.has("content.review");
  const canPublish = actor.permissions.has("content.publish");
  return (
    <>
      <PageTitle title="Review queue" description="Pages, news and stories waiting for review, approved and ready to publish, or scheduled. Oldest first." />
      {items.length ? (
        <Card>
          <Table head={["Content", "Type", "Status", "Last change", ""]}>
            {items.map((r) => (
              <tr key={`${r.kind}-${r.id}`}>
                <Td>
                  <Link href={href(r.kind, r.id)} className="font-medium hover:text-brand-800">
                    {r.title}
                  </Link>
                  {r.publishedAt && <span className="block text-xs text-ink-500">Changes to a live item</span>}
                  {r.reviewNote && <span className="block text-xs text-ink-500">Note: {r.reviewNote}</span>}
                </Td>
                <Td className="text-ink-500">{KIND[r.kind]}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                  {r.status === "SCHEDULED" && r.scheduledAt && <span className="block text-xs text-ink-500">{fmtDateTime(r.scheduledAt)}</span>}
                </Td>
                <Td className="text-ink-500">{fmtDateTime(r.updatedAt)}</Td>
                <Td className="text-right whitespace-nowrap">
                  {r.status === "REVIEW" && canReview && (
                    <ActionButton action={workflow} fields={{ kind: r.kind, id: r.id, op: "approve" }} variant="primary">
                      Approve
                    </ActionButton>
                  )}
                  {r.status === "APPROVED" && canPublish && (
                    <ActionButton action={workflow} fields={{ kind: r.kind, id: r.id, op: "publish" }} variant="primary" confirm="Publish now?" confirmLabel="Publish">
                      Publish
                    </ActionButton>
                  )}
                  <Link href={href(r.kind, r.id)} className="ml-2 text-sm text-brand-700 hover:underline">
                    Open
                  </Link>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="Nothing waiting" body="Content submitted for review, approved or scheduled appears here." />
      )}
    </>
  );
}
