import Link from "next/link";
import { notFound } from "next/navigation";
import { business } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, StatusBadge, fmtDate } from "@ysb/ui";
import { BusinessForm } from "@/components/business-form";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { businessImageAction, deleteBusinessAction, updateBusinessAction, uploadDocAction } from "@/app/actions/member";
import { getCategories, getGeo } from "@/lib/geo";
import { requireActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";

export default async function EditBusiness({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const actor = await requireActor();
  const { id } = await params;
  const sp = await searchParams;
  const b = (await business.myBusinesses(actor)).find((x) => x.id === id);
  if (!b) notFound();
  const owner = b.ownerId === actor.id;
  const [cats, geo] = await Promise.all([getCategories(), getGeo()]);
  const app = b.verificationApps[0];
  return (
    <>
      <PageTitle title={b.name} description={<>Verification: <StatusBadge status={b.verificationStatus} /> · <Link href={`/startups/${b.slug}`} className="text-brand-700">View public page</Link></>} />
      {sp.created && (
        <Alert tone="success" className="mb-6" title="Business created">
          Submitted for verification. It's listed as Pending until approved. Upload documents below to speed up review.
        </Alert>
      )}
      {!owner && <Alert className="mb-6">You're a team member of this business. Only the owner can edit it.</Alert>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-6">{owner ? <BusinessForm action={updateBusinessAction} b={b} submitLabel="Save changes" categories={cats.map((c) => ({ value: c.id, label: c.name }))} districts={geo.districts.map((d) => ({ value: d.id, label: d.name }))} /> : <p className="text-sm text-ink-500">{b.description}</p>}</Card>
        {owner && (
          <div className="space-y-6">
            <Card>
              <CardHeader title="Verification" description="Documents go to encrypted private storage and are visible only to authorised reviewers. They're deleted 90 days after a decision." />
              <div className="space-y-4 p-5">
                {app?.decisionReason && (
                  <Alert tone={app.status === "MORE_INFO" ? "warning" : app.status === "REJECTED" ? "error" : "info"} title="Reviewer message">
                    {app.decisionReason}
                  </Alert>
                )}
                {app?.documents.length ? (
                  <ul className="space-y-1 text-sm">
                    {app.documents.map((d) => (
                      <li key={d.id}>
                        {d.docType}: <span className="text-ink-500">{d.fileName}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-500">No documents uploaded yet.</p>
                )}
                {b.verificationStatus !== "VERIFIED" && (
                  <ActionForm action={uploadDocAction} className="space-y-3">
                    <input type="hidden" name="id" value={b.id} />
                    <FSelect name="docType" label="Document type" options={["Trade licence", "RJSC certificate", "TIN certificate", "Founder ID (verification only)", "Student ID", "Other supporting document"].map((v) => ({ value: v, label: v }))} />
                    <FInput name="file" label="File" type="file" accept="application/pdf,image/jpeg,image/png" required hint="PDF, JPG or PNG · max 5 MB" />
                    <Submit size="sm">Upload document</Submit>
                  </ActionForm>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title="Logo & cover image" />
              <div className="space-y-4 p-5">
                {b.logoKey && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(b.logoKey)!} alt="Current logo" className="size-16 rounded-xl border border-ink-200 object-cover" />
                )}
                <ActionForm action={businessImageAction} className="space-y-3">
                  <input type="hidden" name="id" value={b.id} />
                  <FSelect name="field" label="Image" options={[{ value: "logoKey", label: "Logo" }, { value: "coverKey", label: "Cover image" }]} />
                  <FInput name="file" label="Image file" type="file" accept="image/jpeg,image/png,image/webp" required hint="JPG, PNG or WebP · max 3 MB" />
                  <Submit size="sm">Upload</Submit>
                </ActionForm>
              </div>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-red-700">Delete business</p>
              <p className="mt-1 text-sm text-ink-500">Removes the listing from the directory. Created {fmtDate(b.createdAt)}.</p>
              <ActionButton action={deleteBusinessAction} fields={{ id: b.id }} variant="danger" className="mt-3" confirm={`Delete “${b.name}”?`} confirmLabel="Delete">
                Delete
              </ActionButton>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
