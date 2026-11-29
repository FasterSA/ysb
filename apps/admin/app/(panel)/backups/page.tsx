import { backups, storageMode } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, PageTitle, Table, Td, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, Submit } from "@/components/form";
import { createBackup, deleteBackup, restoreBackup, verifyBackup } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Backups & disaster recovery" };

export default async function BackupsPage() {
  const actor = await requireAdmin("backups.manage");
  const list = await backups.listBackups(actor);
  const mode = storageMode();

  return (
    <>
      <PageTitle
        title="Backup & disaster recovery"
        description="Create AES-256-GCM encrypted, SHA-256 checksummed logical snapshots, verify integrity, and perform password-confirmed restores."
      />

      {mode === "local" && (
        <Alert tone="warning" className="mb-6">
          Backups are currently written to local private storage. For production disaster recovery, configure off-site S3 / Cloudflare R2 storage and run <code>deploy/backup.sh</code> on a scheduled off-site cron job.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Backup history" description="Backups are encrypted at rest and never exposed publicly." />
          <Table head={["Created", "Status", "Size", "SHA-256", "Actions"]}>
            {list.map((b) => (
              <tr key={b.id}>
                <Td>
                  <p className="text-xs font-medium">{fmtDateTime(b.createdAt)}</p>
                  {b.notes && <p className="text-xs text-ink-500">{b.notes}</p>}
                </Td>
                <Td>
                  <Badge tone={b.status === "VERIFIED" ? "green" : b.status === "FAILED" ? "red" : "amber"}>{b.status}</Badge>
                </Td>
                <Td className="tabular-nums text-xs text-ink-600">{Math.max(1, Math.round(b.sizeBytes / 1024))} KB</Td>
                <Td className="font-mono text-[11px] text-ink-500">{b.checksum ? `${b.checksum.slice(0, 12)}…` : "—"}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    <ActionButton action={verifyBackup} fields={{ id: b.id }} variant="outline">
                      Verify
                    </ActionButton>
                    <ActionButton action={deleteBackup} fields={{ id: b.id }} variant="danger" confirm="Delete this backup snapshot permanently?" confirmLabel="Delete">
                      Delete
                    </ActionButton>
                  </div>
                </Td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <Td colSpan={5} className="py-6 text-center text-ink-500">No backups created yet.</Td>
              </tr>
            )}
          </Table>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Create encrypted backup now" description="Captures website settings, themes, pages, sections, navigation, blocks, templates, languages, translations, policies, roles and approval rules." />
            <ActionForm action={createBackup} className="space-y-3 p-5" onSuccessReset>
              <FInput name="notes" label="Backup label / notes" placeholder="e.g. Before summit launch" />
              <Submit size="sm">Create & verify backup</Submit>
            </ActionForm>
          </Card>

          {list.some((b) => b.status === "VERIFIED") && (
            <Card>
              <CardHeader title="Guarded settings restore" description="Restores website settings from a verified backup. Requires password confirmation and is recorded in the immutable audit log." />
              <ActionForm action={restoreBackup} className="space-y-3 p-5" onSuccessReset>
                <div className="space-y-1">
                  <label htmlFor="restore-id" className="text-sm font-medium text-ink-700">Verified backup</label>
                  <select id="restore-id" name="id" required className="h-9 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm">
                    {list.filter((b) => b.status === "VERIFIED").map((b) => (
                      <option key={b.id} value={b.id}>
                        {fmtDateTime(b.createdAt)} {b.notes ? `— ${b.notes}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <FInput name="password" type="password" label="Confirm your admin password" required />
                <Submit size="sm" variant="danger">Verify & restore settings</Submit>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
