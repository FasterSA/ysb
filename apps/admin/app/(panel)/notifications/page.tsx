import { automation, emailConfigured } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, PageTitle, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { saveNotificationTemplate, sendCampaign } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Notifications & campaigns" };

export default async function NotificationsPage() {
  const actor = await requireAdmin("notifications.send");
  const [templates, campaigns] = await Promise.all([
    automation.listNotificationTemplates(actor),
    automation.listNotificationCampaigns(actor),
  ]);

  return (
    <>
      <PageTitle
        title="Notification automation & campaigns"
        description="Manage reusable notification templates across channels and send targeted announcements with delivery tracking."
      />
      {!emailConfigured() && (
        <Alert tone="info" className="mb-6">
          Email (SMTP) is not configured yet — campaigns are delivered as in-app notifications. Configure SMTP/Resend/SendGrid in Integration Hub to enable email delivery.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Send targeted campaign" description="Respects member notification preferences and records delivery counts." />
          <ActionForm action={sendCampaign} className="space-y-3 p-5" onSuccessReset>
            <FInput name="title" label="Title / subject" required placeholder="e.g. National Startup Awards 2027 nominations are open" />
            <div className="grid gap-3 sm:grid-cols-2">
              <FSelect
                name="audience"
                label="Audience segment"
                defaultValue="all"
                options={[
                  { value: "all", label: "All active members" },
                  { value: "founder", label: "Founders" },
                  { value: "student", label: "Students" },
                  { value: "mentor", label: "Mentors" },
                  { value: "investor", label: "Investors" },
                  { value: "campus_ambassador", label: "Campus ambassadors" },
                ]}
              />
              <FSelect
                name="channel"
                label="Channel"
                defaultValue="IN_APP"
                options={[
                  { value: "IN_APP", label: "In-app notification" },
                  { value: "EMAIL", label: "Email + In-app" },
                ]}
              />
            </div>
            <FTextarea name="body" label="Message" rows={4} required />
            <FInput name="href" label="Optional link (/path)" placeholder="/awards" />
            <Submit size="sm">Send campaign</Submit>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Create / edit notification template" description="Supports dynamic variables such as {{name}}, {{event}}, {{date}}." />
          <ActionForm action={saveNotificationTemplate} className="space-y-3 p-5" onSuccessReset>
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="key" label="Template key" required placeholder="e.g. event_reminder" />
              <FInput name="name" label="Display name" required placeholder="Event reminder" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FSelect name="channel" label="Channel" defaultValue="IN_APP" options={[{ value: "IN_APP", label: "In-app" }, { value: "EMAIL", label: "Email" }, { value: "SMS", label: "SMS" }, { value: "PUSH", label: "Web Push" }]} />
              <FInput name="variables" label="Variables (comma-separated)" placeholder="name, event, date" />
            </div>
            <FInput name="subject" label="Subject / title" required />
            <FTextarea name="body" label="Template body" rows={3} required />
            <Submit size="sm">Save template</Submit>
          </ActionForm>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Campaign delivery log" />
          <Table head={["Campaign", "Audience", "Delivered", "Sent"]}>
            {campaigns.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium">{c.title}</Td>
                <Td><Badge tone="outline">{c.audience}</Badge></Td>
                <Td className="tabular-nums text-xs">{c.sentCount} sent {c.failedCount ? `(${c.failedCount} failed)` : ""}</Td>
                <Td className="text-xs text-ink-500">{c.sentAt ? fmtDateTime(c.sentAt) : c.status}</Td>
              </tr>
            ))}
            {!campaigns.length && (
              <tr>
                <Td colSpan={4} className="py-6 text-center text-ink-500">No campaigns sent yet.</Td>
              </tr>
            )}
          </Table>
        </Card>

        <Card>
          <CardHeader title="Saved templates" />
          <Table head={["Key", "Name", "Channel", "Status"]}>
            {templates.map((t) => (
              <tr key={t.id}>
                <Td className="font-mono text-xs">{t.key}</Td>
                <Td className="font-medium">{t.name}</Td>
                <Td><Badge tone="outline">{t.channel}</Badge></Td>
                <Td><Badge tone={t.active ? "green" : "neutral"}>{t.active ? "Active" : "Paused"}</Badge></Td>
              </tr>
            ))}
            {!templates.length && (
              <tr>
                <Td colSpan={4} className="py-6 text-center text-ink-500">No notification templates yet.</Td>
              </tr>
            )}
          </Table>
        </Card>
      </div>
    </>
  );
}
