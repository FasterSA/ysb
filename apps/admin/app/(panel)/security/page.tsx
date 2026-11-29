import { security } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { createSecurityIncident, revokeSession, updateSecurityIncident } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Security center" };

export default async function SecurityPage() {
  const actor = await requireAdmin("security.manage");
  const [sessions, logins, incidents] = await Promise.all([
    security.listActiveSessions(actor),
    security.loginHistory(actor, 60),
    security.listSecurityIncidents(actor),
  ]);

  return (
    <>
      <PageTitle
        title="Security center"
        description="Monitor active sessions across Admin & Web, inspect login and failed-login history, and track security incidents."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader title="Active sessions" description={`${sessions.length} unexpired sessions across Admin Panel and public website`} />
          <Table head={["User", "App", "2FA", "IP / Device", "Last seen", ""]}>
            {sessions.map((s) => (
              <tr key={s.id}>
                <Td>
                  <p className="font-medium">{s.user.profile?.fullName ?? s.user.email}</p>
                  <p className="text-xs text-ink-500">{s.user.email}</p>
                </Td>
                <Td><Badge tone={s.app === "ADMIN" ? "navy" : "outline"}>{s.app}</Badge></Td>
                <Td><Badge tone={s.mfaVerified ? "green" : "amber"}>{s.mfaVerified ? "Verified" : "Pending"}</Badge></Td>
                <Td className="max-w-xs truncate text-xs text-ink-600">{s.ip ?? "—"} · {s.userAgent ?? "—"}</Td>
                <Td className="text-xs text-ink-500">{fmtDateTime(s.lastSeenAt)}</Td>
                <Td>
                  <ActionButton action={revokeSession} fields={{ id: s.id }} variant="danger" confirm={`Revoke ${s.app} session for ${s.user.email}?`} confirmLabel="Revoke">
                    Revoke
                  </ActionButton>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader title="Security incidents" description="Track suspicious activity, account lockouts, and incident response." />
            <Table head={["Incident", "Severity", "Status", "Logged", "Action"]}>
              {incidents.map((inc) => (
                <tr key={inc.id}>
                  <Td>
                    <p className="font-medium">{inc.title}</p>
                    <p className="text-xs text-ink-500">{inc.details.slice(0, 120)}</p>
                  </Td>
                  <Td>
                    <Badge tone={inc.severity === "CRITICAL" || inc.severity === "HIGH" ? "red" : inc.severity === "MEDIUM" ? "amber" : "neutral"}>{inc.severity}</Badge>
                  </Td>
                  <Td><Badge tone={inc.status === "RESOLVED" ? "green" : "amber"}>{inc.status}</Badge></Td>
                  <Td className="text-xs text-ink-500">{fmtDateTime(inc.createdAt)}</Td>
                  <Td>
                    {inc.status !== "RESOLVED" && (
                      <ActionButton action={updateSecurityIncident} fields={{ id: inc.id, status: "RESOLVED" }} variant="outline">
                        Mark resolved
                      </ActionButton>
                    )}
                  </Td>
                </tr>
              ))}
              {!incidents.length && (
                <tr>
                  <Td colSpan={5} className="py-6 text-center text-ink-500">No security incidents recorded.</Td>
                </tr>
              )}
            </Table>
          </Card>

          <Card className="h-fit">
            <CardHeader title="Log security incident" />
            <ActionForm action={createSecurityIncident} className="space-y-3 p-5" onSuccessReset>
              <FInput name="title" label="Title" required placeholder="e.g. Repeated failed admin login attempts" />
              <FSelect name="severity" label="Severity" defaultValue="MEDIUM" options={[{ value: "LOW", label: "Low" }, { value: "MEDIUM", label: "Medium" }, { value: "HIGH", label: "High" }, { value: "CRITICAL", label: "Critical" }]} />
              <FTextarea name="details" label="Incident details & actions taken" rows={4} required />
              <Submit size="sm">Record incident</Submit>
            </ActionForm>
          </Card>
        </div>

        <Card>
          <CardHeader title="Authentication & login history" description="Recent sign-ins, failed logins, 2FA events, and password resets from the immutable audit trail." />
          <Table head={["Time", "Event", "Account", "Summary", "IP"]}>
            {logins.map((l) => (
              <tr key={l.id}>
                <Td className="text-xs text-ink-500 whitespace-nowrap">{fmtDateTime(l.createdAt)}</Td>
                <Td>
                  <Badge tone={l.action.includes("failed") ? "red" : "green"}>{l.action}</Badge>
                </Td>
                <Td className="text-xs">{l.actorEmail ?? "—"}</Td>
                <Td className="text-xs text-ink-700">{l.summary}</Td>
                <Td className="font-mono text-xs text-ink-500">{l.ip ?? "—"}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
