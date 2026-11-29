import Link from "next/link";
import { cms, PAGE_TEMPLATES } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FTextarea, Submit } from "@/components/form";
import { deleteTemplate, duplicateTemplate, importTemplate, updateTemplate } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Page templates" };

export default async function TemplatesPage() {
  const actor = await requireAdmin("content.view");
  const customTemplates = await cms.listTemplates(actor);
  const canEdit = actor.permissions.has("content.edit");
  const canPublish = actor.permissions.has("content.publish");

  return (
    <>
      <PageTitle
        title="Page templates"
        description="Ready-made starter layouts and custom templates saved from any page. Use them when creating a new page."
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Custom templates" description="Saved from existing pages or imported via validated JSON." />
            <div className="divide-y divide-ink-100">
              {customTemplates.length ? (
                customTemplates.map((tpl) => {
                  const sections = Array.isArray(tpl.sections) ? tpl.sections : [];
                  const exportPayload = JSON.stringify({ name: tpl.name, category: tpl.category, description: tpl.description, sections }, null, 2);
                  return (
                    <details key={tpl.id} className="group">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3.5 [&::-webkit-details-marker]:hidden">
                        <span className="font-medium">{tpl.name}</span>
                        <Badge tone="outline">{tpl.category}</Badge>
                        {tpl.isDefault && <Badge tone="green">Default</Badge>}
                        <span className="ml-auto text-xs text-ink-500">
                          {sections.length} sections · {fmtDate(tpl.updatedAt)}
                        </span>
                      </summary>
                      <div className="space-y-4 border-t border-ink-100 bg-ink-50/40 p-5">
                        {canEdit && (
                          <ActionForm action={updateTemplate} className="space-y-3">
                            <input type="hidden" name="id" value={tpl.id} />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <FInput name="name" label="Name" defaultValue={tpl.name} required />
                              <FInput name="category" label="Category" defaultValue={tpl.category} />
                            </div>
                            <FInput name="description" label="Description" defaultValue={tpl.description ?? ""} />
                            <FCheckbox name="isDefault" label="Set as default template for new pages" defaultChecked={tpl.isDefault} />
                            <Submit size="sm">Save template metadata</Submit>
                          </ActionForm>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/content?template=${encodeURIComponent(tpl.slug)}`} className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-xs font-medium text-white hover:bg-brand-700">
                            Use template →
                          </Link>
                          {canEdit && (
                            <ActionButton action={duplicateTemplate} fields={{ id: tpl.id }} variant="outline">
                              Duplicate
                            </ActionButton>
                          )}
                          {canPublish && !tpl.isSystem && (
                            <ActionButton action={deleteTemplate} fields={{ id: tpl.id }} variant="danger" confirm={`Delete template “${tpl.name}”?`} confirmLabel="Delete">
                              Delete
                            </ActionButton>
                          )}
                        </div>
                        <details className="rounded-lg border border-ink-200 bg-white p-3">
                          <summary className="cursor-pointer text-xs font-medium text-ink-600">Export template JSON</summary>
                          <pre className="mt-2 max-h-48 overflow-auto rounded bg-ink-50 p-2 text-[11px] text-ink-700">{exportPayload}</pre>
                        </details>
                      </div>
                    </details>
                  );
                })
              ) : (
                <div className="p-5">
                  <EmptyState title="No custom templates yet" body="Open any page in the Page Builder and click “Save as template”, or import a validated JSON template on the right." />
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Built-in starter templates" description="Always available when creating a new page." />
            <ul className="divide-y divide-ink-100">
              {Object.entries(PAGE_TEMPLATES).map(([key, tpl]) => (
                <li key={key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="font-medium">{tpl.label}</p>
                    <p className="text-xs text-ink-500">
                      {tpl.description} · {tpl.sections.length} sections
                    </p>
                  </div>
                  <Link href={`/content?template=${key}`} className="inline-flex h-8 items-center rounded-lg border border-ink-300 bg-white px-3 text-xs font-medium hover:bg-ink-50">
                    Use template →
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {canEdit && (
          <Card className="h-fit">
            <CardHeader title="Import template JSON" description="Paste exported template JSON. Every section type and field is validated against the CMS schema." />
            <ActionForm action={importTemplate} className="space-y-3 p-5" onSuccessReset>
              <FTextarea
                name="json"
                label="Template JSON"
                rows={10}
                required
                placeholder={'{\n  "name": "My Landing Page",\n  "category": "Campaign",\n  "sections": [{ "type": "pageHeader", "data": { "title": "Hello" } }]\n}'}
              />
              <Submit size="sm">Validate & import</Submit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
