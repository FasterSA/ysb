import { members, PERMISSIONS } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, Submit } from "@/components/form";
import { deleteRole, saveRole } from "@/app/actions/admin";
import { duplicateRole, toggleRoleDisabled } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Roles & permissions" };
const byModule = Object.entries(PERMISSIONS).reduce<Record<string, [string, string][]>>((acc, [k, [m, d]]) => ((acc[m] ??= []).push([k, d]), acc), {});

function PermGrid({ selected }: { selected: string[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Object.entries(byModule).map(([m, list]) => (
        <fieldset key={m}>
          <legend className="mb-1 text-xs font-semibold tracking-wide text-ink-500 uppercase">{m}</legend>
          {list.map(([k, d]) => <FCheckbox key={k} name="permissions" value={k} label={<span className="font-mono text-xs">{k}</span>} description={d} defaultChecked={selected.includes(k)} className="py-1" />)}
        </fieldset>
      ))}
    </div>
  );
}

export default async function Roles() {
  const actor = await requireAdmin("members.view");
  const roles = await members.listRoles(actor);
  const canManage = actor.permissions.has("roles.manage");
  return (
    <>
      <PageTitle title="Roles & permissions" description="Least-privilege access: each role sees only its modules. Permissions are enforced on the server." />
      <div className="space-y-4">
        {roles.map((r) => (
          <details key={r.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{r.name}</span>
              {r.isStaff && <Badge tone="navy">Staff</Badge>}
              {r.isSystem && <Badge>System</Badge>}
              {r.disabled && <Badge tone="red">Disabled</Badge>}
              <span className="text-sm text-ink-500">{r.description}</span>
              <span className="ml-auto text-xs text-ink-500">{r._count.users} members · {r.permissions.length} permissions</span>
            </summary>
            <div className="border-t border-ink-100 p-5">
              {canManage && r.key !== "super_admin" ? (
                <ActionForm action={saveRole} className="space-y-4">
                  <input type="hidden" name="id" value={r.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FInput name="name" label="Name" defaultValue={r.name} />
                    <FInput name="description" label="Description" defaultValue={r.description ?? ""} />
                  </div>
                  <FCheckbox name="isStaff" label="Staff role (can access the Admin Panel with admin.access)" defaultChecked={r.isStaff} />
                  <PermGrid selected={r.permissions.map((p) => p.permission.key)} />
                  <div className="flex gap-2">
                    <Submit size="sm">Save role</Submit>
                  </div>
                </ActionForm>
              ) : (
                <div className="flex flex-wrap gap-1">{r.permissions.map((p) => <Badge key={p.permissionId} tone="outline">{p.permission.key}</Badge>)}</div>
              )}
              {canManage && r.key !== "super_admin" && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                  <ActionButton action={duplicateRole} fields={{ id: r.id }} variant="outline">
                    Duplicate role
                  </ActionButton>
                  <ActionButton action={toggleRoleDisabled} fields={{ id: r.id, disabled: r.disabled ? "0" : "1" }} variant="outline" confirm={r.disabled ? `Re-enable role ${r.name}?` : `Disable role ${r.name}? Staff with only this role will lose Admin access.`} confirmLabel={r.disabled ? "Enable" : "Disable"}>
                    {r.disabled ? "Enable role" : "Disable role"}
                  </ActionButton>
                  {!r.isSystem && (
                    <ActionButton action={deleteRole} fields={{ id: r.id }} variant="danger" confirm={`Delete role ${r.name}?`} confirmLabel="Delete">
                      Delete role
                    </ActionButton>
                  )}
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
      {canManage && (
        <Card className="mt-6">
          <CardHeader title="Create custom role" />
          <ActionForm action={saveRole} className="space-y-4 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="name" label="Name" required />
              <FInput name="description" label="Description" />
            </div>
            <FCheckbox name="isStaff" label="Staff role" defaultChecked />
            <PermGrid selected={["admin.access", "dashboard.view"]} />
            <Submit size="sm">Create role</Submit>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
