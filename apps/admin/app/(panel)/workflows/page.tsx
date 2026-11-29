import { automation } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { deleteWorkflow, saveWorkflow, simulateWorkflow, toggleWorkflow } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Workflow builder" };

export default async function WorkflowsPage() {
  const actor = await requireAdmin("workflows.manage");
  const list = await automation.listWorkflows(actor);

  return (
    <>
      <PageTitle
        title="Visual workflow & business rules builder"
        description="Build safe, no-code automation rules from predefined triggers, conditions and actions. Test with simulation mode and review execution logs."
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          {list.length ? (
            list.map((wf) => {
              const conditions = (Array.isArray(wf.conditions) ? wf.conditions : []) as automation.WorkflowCondition[];
              const actions = (Array.isArray(wf.actions) ? wf.actions : []) as automation.WorkflowAction[];
              return (
                <Card key={wf.id}>
                  <CardHeader
                    title={
                      <span className="flex flex-wrap items-center gap-2">
                        <span>{wf.name}</span>
                        <Badge tone={wf.enabled ? "green" : "neutral"}>{wf.enabled ? "Enabled" : "Disabled"}</Badge>
                        <Badge tone="outline">v{wf.version} · {wf.status}</Badge>
                      </span>
                    }
                    description={wf.description || `Trigger: ${wf.trigger}`}
                  />
                  <div className="space-y-4 p-5 text-sm">
                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-lg border border-ink-200 bg-ink-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">1. Trigger</p>
                        <p className="mt-1 font-mono text-xs text-ink-900">{wf.trigger}</p>
                      </div>
                      <div className="rounded-lg border border-ink-200 bg-ink-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">2. Conditions</p>
                        {conditions.length ? (
                          conditions.map((c, i) => (
                            <p key={i} className="mt-1 font-mono text-xs text-ink-900">
                              {c.field} {c.op} “{c.value}”
                            </p>
                          ))
                        ) : (
                          <p className="mt-1 text-xs text-ink-500">Always match</p>
                        )}
                      </div>
                      <div className="rounded-lg border border-ink-200 bg-ink-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">3. Actions</p>
                        {actions.map((a, i) => (
                          <p key={i} className="mt-1 font-mono text-xs text-ink-900">
                            {a.type}
                          </p>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <ActionButton action={toggleWorkflow} fields={{ id: wf.id, enabled: wf.enabled ? "0" : "1" }} variant={wf.enabled ? "outline" : "primary"}>
                        {wf.enabled ? "Disable" : "Enable"}
                      </ActionButton>
                      <ActionButton action={deleteWorkflow} fields={{ id: wf.id }} variant="danger" confirm={`Delete workflow “${wf.name}”?`} confirmLabel="Delete">
                        Delete
                      </ActionButton>
                    </div>

                    <ActionForm action={simulateWorkflow} className="flex flex-wrap items-end gap-2 border-t border-ink-100 pt-3">
                      <input type="hidden" name="id" value={wf.id} />
                      <FInput name="context" label="Test / simulate with JSON payload" defaultValue='{"role":"founder","status":"PENDING"}' className="min-w-64 flex-1" />
                      <Submit size="sm" variant="outline">Run simulation</Submit>
                    </ActionForm>

                    {wf.runs.length > 0 && (
                      <div className="border-t border-ink-100 pt-3">
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">Recent executions ({wf._count.runs})</p>
                        <ul className="space-y-1 text-xs text-ink-600">
                          {wf.runs.map((r) => (
                            <li key={r.id} className="flex items-center justify-between rounded bg-ink-50 px-2.5 py-1.5">
                              <span>
                                <Badge tone={r.status === "FAILED" ? "red" : "green"}>{r.status}</Badge>{" "}
                                {Array.isArray(r.log) ? String((r.log as string[])[1] ?? "") : ""}
                              </span>
                              <span className="text-ink-400">{fmtDateTime(r.createdAt)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          ) : (
            <EmptyState title="No workflows configured" body="Create an automation workflow on the right using predefined triggers, conditions and safe actions." />
          )}
        </div>

        <Card className="h-fit">
          <CardHeader title="Create workflow" description="Predefined triggers & actions only (no arbitrary code execution)." />
          <ActionForm action={saveWorkflow} className="space-y-3 p-5" onSuccessReset>
            <FInput name="name" label="Workflow name" required placeholder="e.g. Notify reviewers on submission" />
            <FTextarea name="description" label="Description" rows={2} />
            <FSelect name="trigger" label="When this happens (Trigger)" options={automation.WORKFLOW_TRIGGERS.map((t) => ({ value: t.key, label: t.label }))} defaultValue="content.submitted" />
            <div className="rounded-lg border border-ink-200 bg-ink-50 p-3 space-y-2">
              <p className="text-xs font-semibold text-ink-700">Optional condition</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <FInput name="condField" label="Field" placeholder="role" />
                <FSelect name="condOp" label="Operator" defaultValue="equals" options={[{ value: "equals", label: "equals" }, { value: "not_equals", label: "not equals" }, { value: "contains", label: "contains" }]} />
                <FInput name="condValue" label="Value" placeholder="founder" />
              </div>
            </div>
            <FSelect name="actionType" label="Then do this (Action)" options={automation.WORKFLOW_ACTIONS.map((a) => ({ value: a.key, label: a.label }))} defaultValue="send_notification" />
            <FInput name="actionTarget" label="Target role / queue" placeholder="e.g. reviewer" />
            <FInput name="actionMessage" label="Action message" placeholder="e.g. New item ready for review" />
            <FSelect name="status" label="Status" defaultValue="PUBLISHED" options={[{ value: "PUBLISHED", label: "Published" }, { value: "DRAFT", label: "Draft" }]} />
            <FCheckbox name="enabled" label="Enable immediately" defaultChecked />
            <Submit size="sm">Save workflow</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
