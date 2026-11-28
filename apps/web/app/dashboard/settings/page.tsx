import { prisma } from "@ysb/db";
import { emailConfigured } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, StatusBadge } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { changePasswordAction } from "@/app/actions/auth";
import { deleteAccountAction, investorProfileAction, notificationPrefsAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Settings() {
  const actor = await requireActor();
  const [pref, inv] = await Promise.all([prisma.notificationPreference.findUnique({ where: { userId: actor.id } }), prisma.investor.findUnique({ where: { userId: actor.id } })]);
  const mail = emailConfigured();
  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Notification preferences" description="In-app notifications are always on for safety alerts and application decisions." />
          <ActionForm action={notificationPrefsAction} className="space-y-3 p-5">
            {[
              ["connections", "Connection requests"],
              ["events", "Event reminders"],
              ["mentorship", "Mentorship updates"],
              ["awards", "Award status changes"],
              ["opportunities", "New opportunities"],
              ["announcements", "Organisational announcements"],
            ].map(([k, l]) => (
              <FCheckbox key={k} name={k} label={l} defaultChecked={pref ? (pref as unknown as Record<string, boolean>)[k] : true} />
            ))}
            <div className="border-t border-ink-100 pt-3">
              <FCheckbox name="email" label="Also send by email" description={mail ? "Uses the address on your account." : "Email delivery is not configured yet. Your preference is saved for when it is."} defaultChecked={pref?.email} />
            </div>
            <Submit size="sm">Save preferences</Submit>
          </ActionForm>
        </Card>
        <Card>
          <CardHeader title="Password" description={`Signed in as ${actor.email}`} />
          <ActionForm action={changePasswordAction} className="space-y-4 p-5" onSuccessReset>
            <FInput name="currentPassword" label="Current password" type="password" autoComplete="current-password" required />
            <FInput name="newPassword" label="New password" type="password" autoComplete="new-password" required hint="At least 8 characters." />
            <Submit size="sm">Change password</Submit>
          </ActionForm>
        </Card>
        <Card id="investor">
          <CardHeader title="Investor profile" description="Apply to join the investor network. Approved investors can discover verified ventures that opt in." action={inv ? <StatusBadge status={inv.approvalStatus} /> : undefined} />
          {actor.isMinor ? (
            <p className="p-5 text-sm text-ink-500">Investors must be 18 or older.</p>
          ) : (
            <ActionForm action={investorProfileAction} className="grid gap-4 p-5 sm:grid-cols-2">
              <FInput name="firmName" label="Firm / network (optional)" defaultValue={inv?.firmName ?? ""} />
              <FSelect name="investorType" label="Investor type" options={["Angel", "Venture capital", "Impact fund", "Corporate", "Accelerator"].map((v) => ({ value: v, label: v }))} defaultValue={inv?.investorType ?? "Angel"} />
              <FInput name="sectors" label="Sectors" hint="Comma separated" defaultValue={inv?.sectors.join(", ")} className="sm:col-span-2" />
              <FInput name="ticketMinBdt" label="Typical ticket from (BDT)" type="number" defaultValue={inv?.ticketMinBdt ?? ""} />
              <FInput name="ticketMaxBdt" label="Typical ticket to (BDT)" type="number" defaultValue={inv?.ticketMaxBdt ?? ""} />
              <FTextarea name="thesis" label="Investment thesis" rows={3} defaultValue={inv?.thesis ?? ""} className="sm:col-span-2" />
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                {[["IDEA", "Idea"], ["VALIDATION", "Validation"], ["EARLY", "Early"], ["GROWTH", "Growth"], ["ESTABLISHED", "Established"]].map(([v, l]) => (
                  <FCheckbox key={v} name="stages" value={v} label={l} defaultChecked={inv?.stages.includes(v as "IDEA")} />
                ))}
              </div>
              <Submit size="sm">{inv ? "Save investor profile" : "Apply as investor"}</Submit>
            </ActionForm>
          )}
        </Card>
        <Card>
          <CardHeader title="Your data" description="Privacy rights: export or delete your data." />
          <div className="space-y-4 p-5">
            <a href="/api/v1/me/export" className="inline-flex h-9 items-center rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">
              Download my data (JSON)
            </a>
            <Alert tone="warning">Deleting your account removes your profile from the directory and signs you out everywhere. Some records (e.g. audit logs) are retained as described in the Data Retention Policy.</Alert>
            <ActionForm action={deleteAccountAction} className="flex flex-wrap items-end gap-3">
              <FInput name="confirm" label='Type "DELETE" to confirm' className="w-48" />
              <Submit variant="danger" size="md">Delete my account</Submit>
            </ActionForm>
          </div>
        </Card>
      </div>
    </>
  );
}
