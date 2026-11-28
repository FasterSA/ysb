import { prisma } from "@ysb/db";
import { emailConfigured } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, Stat } from "@ysb/ui";
import { ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { sendAnnouncement } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Notifications" };
export default async function Notifications() {
  await requireAdmin("notifications.send");
  const [total, emailed, unread] = await Promise.all([prisma.notification.count(), prisma.notification.count({ where: { emailedAt: { not: null } } }), prisma.notification.count({ where: { readAt: null } })]);
  const ok = emailConfigured();
  return (
    <>
      <PageTitle title="Notifications" description="In-app notifications are created automatically for application decisions, mentorship, awards and event updates." />
      <Alert tone={ok ? "success" : "warning"} title={ok ? "Email provider configured" : "Email provider not configured"} className="mb-6">
        {ok ? "Members who opted in to email receive copies of their notifications." : "Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM to enable email. Until then only in-app notifications are delivered, and the site says so honestly."}
      </Alert>
      <div className="mb-6 grid grid-cols-3 gap-3"><Stat label="Notifications sent" value={total} /><Stat label="Also emailed" value={emailed} /><Stat label="Unread" value={unread} /></div>
      <Card>
        <CardHeader title="Send an announcement" description="Delivered in-app (and by email to members who opted in)." />
        <ActionForm action={sendAnnouncement} className="space-y-3 p-5" onSuccessReset>
          <FSelect name="audience" label="Audience" options={[{ value: "all", label: "All active members" }, { value: "founder", label: "Founders" }, { value: "student", label: "Students" }, { value: "mentor", label: "Mentors" }, { value: "investor", label: "Investors" }, { value: "club_executive", label: "Club executives" }, { value: "faculty_advisor", label: "Faculty advisors" }, { value: "district_coordinator", label: "District coordinators" }, { value: "jury_member", label: "Jury members" }]} />
          <FInput name="title" label="Title" required />
          <FTextarea name="body" label="Message" required rows={4} />
          <FInput name="href" label="Link (optional)" placeholder="/events/..." />
          <Submit>Send</Submit>
        </ActionForm>
      </Card>
    </>
  );
}
