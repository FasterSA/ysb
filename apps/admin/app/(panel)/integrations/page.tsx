import { integrations } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, PageTitle, Table, Td, fmtDate, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, Submit } from "@/components/form";
import { createApiKey, createWebhook, deleteWebhook, revokeApiKey, saveIntegration, testIntegration } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Integration hub" };

export default async function IntegrationsPage() {
  const actor = await requireAdmin("integrations.manage");
  const [providers, webhooks, apiKeys] = await Promise.all([
    integrations.listIntegrations(actor),
    integrations.listWebhooks(actor),
    integrations.listApiKeys(actor),
  ]);

  return (
    <>
      <PageTitle
        title="Integration hub"
        description="Configure external providers securely. All secrets are encrypted at rest with AES-256-GCM and never returned in plaintext."
      />

      <Alert tone="info" className="mb-6">
        <strong>Financial Management is a pending business decision.</strong> Payment providers (bKash, SSLCommerz, Stripe) remain disabled until organizational policies are approved.
      </Alert>

      <div className="grid gap-4 xl:grid-cols-2">
        {providers.map((p) => (
          <details key={p.key} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3.5 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{p.name}</span>
              <Badge tone="outline">{p.category}</Badge>
              {p.pendingDecision && <Badge tone="amber">Pending decision</Badge>}
              <span className="ml-auto flex items-center gap-1.5">
                <Badge tone={p.status === "CONFIGURED" ? "green" : p.status === "ERROR" ? "red" : "neutral"}>
                  {p.status === "CONFIGURED" ? (p.enabled ? "Connected" : "Configured (off)") : "Not configured"}
                </Badge>
              </span>
            </summary>
            <div className="space-y-4 border-t border-ink-100 p-5">
              <p className="text-xs text-ink-500">{p.description}</p>
              <ActionForm action={saveIntegration} className="space-y-3">
                <input type="hidden" name="key" value={p.key} />
                {p.configFields.map((cf) => (
                  <FInput key={cf.name} name={`cfg_${cf.name}`} label={cf.label} defaultValue={p.config[cf.name] ?? ""} placeholder={cf.placeholder} />
                ))}
                {p.secretFields.map((sf) => {
                  const hasVal = p.configuredSecrets.includes(sf.name);
                  return (
                    <FInput
                      key={sf.name}
                      type="password"
                      name={`sec_${sf.name}`}
                      label={`${sf.label} ${hasVal ? "(encrypted — leave blank to keep)" : ""}`}
                      placeholder={hasVal ? "••••••••••••" : "Enter secret"}
                    />
                  );
                })}
                {!p.pendingDecision && <FCheckbox name="enabled" label={`Enable ${p.name}`} defaultChecked={p.enabled} />}
                <div className="flex flex-wrap gap-2">
                  <Submit size="sm">Save credentials</Submit>
                </div>
              </ActionForm>
              <div className="flex items-center justify-between border-t border-ink-100 pt-3">
                <span className="text-xs text-ink-500">{p.lastCheckedAt ? `Last verified ${fmtDateTime(p.lastCheckedAt)}` : "Not yet tested"}</span>
                <ActionButton action={testIntegration} fields={{ key: p.key }} variant="outline">
                  Verify configuration
                </ActionButton>
              </div>
            </div>
          </details>
        ))}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Outbound webhooks" description="HMAC-SHA256 signed event notifications to external systems." />
          <div className="divide-y divide-ink-100">
            {webhooks.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{w.name}</p>
                  <p className="truncate font-mono text-xs text-ink-500">{w.url}</p>
                </div>
                <ActionButton action={deleteWebhook} fields={{ id: w.id }} variant="danger" confirm={`Delete webhook “${w.name}”?`} confirmLabel="Delete">
                  Delete
                </ActionButton>
              </div>
            ))}
          </div>
          <ActionForm action={createWebhook} className="space-y-3 border-t border-ink-100 bg-ink-50/50 p-5" onSuccessReset>
            <FInput name="name" label="Endpoint name" required placeholder="e.g. CRM Sync" />
            <FInput name="url" label="HTTPS URL" required placeholder="https://example.org/webhooks/ysb" />
            <div className="flex flex-wrap gap-3">
              {["user.registered", "business.verified", "event.registered", "content.published"].map((ev) => (
                <FCheckbox key={ev} name="events" value={ev} label={<span className="font-mono text-xs">{ev}</span>} defaultChecked />
              ))}
            </div>
            <Submit size="sm">Add webhook</Submit>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="API keys" description="SHA-256 hashed keys for authorized integrations. Raw keys are shown once on creation." />
          <Table head={["Name", "Prefix", "Status", "Created", ""]}>
            {apiKeys.map((k) => (
              <tr key={k.id}>
                <Td className="font-medium">{k.name}</Td>
                <Td className="font-mono text-xs">{k.keyPrefix}…</Td>
                <Td><Badge tone={k.active ? "green" : "neutral"}>{k.active ? "Active" : "Revoked"}</Badge></Td>
                <Td className="text-xs text-ink-500">{fmtDate(k.createdAt)}</Td>
                <Td>
                  {k.active && (
                    <ActionButton action={revokeApiKey} fields={{ id: k.id }} variant="danger" confirm={`Revoke API key “${k.name}”?`} confirmLabel="Revoke">
                      Revoke
                    </ActionButton>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
          <ActionForm action={createApiKey} className="space-y-3 border-t border-ink-100 bg-ink-50/50 p-5" onSuccessReset>
            <FInput name="name" label="Key name" required placeholder="e.g. Mobile App Read-Only" />
            <div className="flex flex-wrap gap-3">
              {["read:public", "read:events", "read:directory"].map((sc) => (
                <FCheckbox key={sc} name="scopes" value={sc} label={<span className="font-mono text-xs">{sc}</span>} defaultChecked={sc === "read:public"} />
              ))}
            </div>
            <Submit size="sm">Generate API key</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
