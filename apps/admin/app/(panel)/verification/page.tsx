import Link from "next/link";
import { business, env, STAGE_LABEL } from "@ysb/core";
import { Card, CardHeader, EmptyState, PageTitle, StatusBadge, Tabs, fmtDate } from "@ysb/ui";
import { ActionForm, FSelect, FTextarea, Submit } from "@/components/form";
import { decideVerification } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Verification" };
export default async function Verification({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const actor = await requireAdmin("verification.view");
  const status = ((await searchParams).status ?? "PENDING") as "PENDING";
  const list = await business.verificationQueue(actor, status);
  const can = actor.permissions.has("verification.decide");
  return (
    <>
      <PageTitle title="Verification queue" description="Only authorised administrators approve verification badges. Every decision is audit-logged." />
      <Tabs current={status} tabs={["PENDING", "MORE_INFO", "VERIFIED", "REJECTED", "ALL"].map((k) => ({ key: k, label: k === "MORE_INFO" ? "More info" : k[0] + k.slice(1).toLowerCase(), href: `?status=${k}` }))} />
      {!list.length && <EmptyState title="Queue is empty" body="New verification applications appear here." />}
      <div className="space-y-4">
        {list.map((a) => (
          <Card key={a.id}>
            <CardHeader
              title={<>{a.business?.name ?? "Member identity"} <span className="font-normal text-ink-500">· {a.subject.toLowerCase()}</span></>}
              description={`Applicant ${a.applicant.profile?.fullName} (${a.applicant.email}) · submitted ${fmtDate(a.createdAt)}`}
              action={<StatusBadge status={a.status} />}
            />
            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                {a.business && (
                  <>
                    <p className="text-ink-700">{a.business.description}</p>
                    <p className="text-ink-500">{a.business.category.name} · {STAGE_LABEL[a.business.stage]} · {a.business.district?.name ?? "—"} · founded {a.business.foundedYear ?? "—"}</p>
                    <a href={`${env.appUrl}/startups/${a.business.slug}`} target="_blank" className="text-brand-700">Public listing ↗</a>
                  </>
                )}
                <div>
                  <p className="font-medium">Documents · encrypted private storage</p>
                  {a.documents.length ? (
                    <ul className="mt-1 space-y-1">
                      {a.documents.map((d) => (
                        <li key={d.id}>
                          <Link href={`/files/verification/${d.id}`} target="_blank" prefetch={false} className="text-brand-700">{d.docType}: {d.fileName}</Link> <span className="text-xs text-ink-500">({Math.round(d.sizeBytes / 1024)} KB)</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-ink-500">No documents uploaded yet.</p>}
                </div>
                {a.decisionReason && <p className="text-ink-500">Last message to applicant: {a.decisionReason}</p>}
                {a.reviewerNote && <p className="text-ink-500">Internal note: {a.reviewerNote}</p>}
              </div>
              {can && (a.status === "PENDING" || a.status === "MORE_INFO") && (
                <ActionForm action={decideVerification} className="space-y-3">
                  <input type="hidden" name="id" value={a.id} />
                  <FSelect name="decision" label="Decision" options={[{ value: "VERIFIED", label: "Approve — award verified badge" }, { value: "MORE_INFO", label: "Request more information" }, { value: "REJECTED", label: "Reject" }]} />
                  <FTextarea name="reason" label="Message to applicant" rows={2} hint="Required for rejection or more-info requests." />
                  <FTextarea name="internalNote" label="Reviewer note (internal)" rows={2} />
                  <Submit>Record decision</Submit>
                </ActionForm>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
