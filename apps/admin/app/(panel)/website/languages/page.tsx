import { i18n } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle, Table, Td } from "@ysb/ui";
import { ActionButton, ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { deleteLanguage, deleteTranslation, saveLanguage, saveTranslation, setDefaultLanguage, toggleLanguage } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Languages & translations" };

export default async function LanguagesPage({ searchParams }: { searchParams: Promise<{ lang?: string; ns?: string; q?: string }> }) {
  const actor = await requireAdmin("settings.website");
  const sp = await searchParams;
  const [progress, translations] = await Promise.all([
    i18n.translationProgress(actor),
    i18n.listTranslations(actor, { languageCode: sp.lang, namespace: sp.ns, q: sp.q }),
  ]);

  return (
    <>
      <PageTitle
        title="Multilingual & translation management"
        description="Add and enable any language (LTR or RTL), track translation completeness, and manage UI, page, navigation, SEO and notification translations with automatic fallback."
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Configured languages" description="Enabled languages appear automatically in the public website language switcher." />
          <Table head={["Language", "Code / Dir", "Progress", "Status", "Actions"]}>
            {progress.map((l) => (
              <tr key={l.code}>
                <Td>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-ink-500">{l.nativeName}</p>
                </Td>
                <Td className="font-mono text-xs">
                  {l.code} · {l.direction.toUpperCase()}
                </Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-100">
                      <div className="h-full bg-brand-600" style={{ width: `${l.pct}%` }} />
                    </div>
                    <span className="text-xs tabular-nums text-ink-600">{l.completed} done ({l.pct}%)</span>
                  </div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {l.isDefault && <Badge tone="green">Default</Badge>}
                    <Badge tone={l.enabled ? "outline" : "neutral"}>{l.enabled ? "Enabled" : "Disabled"}</Badge>
                  </div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {!l.isDefault && (
                      <ActionButton action={setDefaultLanguage} fields={{ code: l.code }} variant="ghost">
                        Set default
                      </ActionButton>
                    )}
                    {!l.isDefault && (
                      <ActionButton action={toggleLanguage} fields={{ code: l.code, enabled: l.enabled ? "0" : "1" }} variant="ghost">
                        {l.enabled ? "Disable" : "Enable"}
                      </ActionButton>
                    )}
                    {!l.isDefault && (
                      <ActionButton action={deleteLanguage} fields={{ code: l.code }} variant="danger" confirm={`Delete ${l.name} and all its translations?`} confirmLabel="Delete">
                        Delete
                      </ActionButton>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Add or update language" />
          <ActionForm action={saveLanguage} className="space-y-3 p-5" onSuccessReset>
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="code" label="ISO code" required placeholder="e.g. ar, hi, fr" />
              <FSelect name="direction" label="Text direction" defaultValue="ltr" options={[{ value: "ltr", label: "LTR (Left to right)" }, { value: "rtl", label: "RTL (Right to left)" }]} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="name" label="English name" required placeholder="Arabic" />
              <FInput name="nativeName" label="Native display name" required placeholder="العربية" />
            </div>
            <FCheckbox name="isDefault" label="Make this the default website language" />
            <Submit size="sm">Save language</Submit>
          </ActionForm>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Translations" description="Only COMPLETED translations are served publicly; missing keys fall back to the default language." />
          <form className="flex flex-wrap gap-2 border-b border-ink-100 px-5 py-3">
            <select name="lang" defaultValue={sp.lang ?? ""} className="h-8 rounded-md border border-ink-300 bg-white px-2 text-xs">
              <option value="">All languages</option>
              {progress.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.code})</option>)}
            </select>
            <select name="ns" defaultValue={sp.ns ?? ""} className="h-8 rounded-md border border-ink-300 bg-white px-2 text-xs">
              <option value="">All namespaces</option>
              {i18n.TRANSLATION_NAMESPACES.map((ns) => <option key={ns} value={ns}>{ns}</option>)}
            </select>
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search key or text…" className="h-8 flex-1 rounded-md border border-ink-300 px-2 text-xs" />
            <button className="h-8 rounded-md border border-ink-300 bg-white px-3 text-xs hover:bg-ink-50">Filter</button>
          </form>
          <Table head={["Lang / Scope", "Key", "Value", "Status", ""]}>
            {translations.map((t) => (
              <tr key={t.id}>
                <Td className="font-mono text-xs">{t.languageCode} · {t.namespace}:{t.entityId}</Td>
                <Td className="font-mono text-xs">{t.field}</Td>
                <Td className="max-w-xs truncate text-sm">{t.value}</Td>
                <Td>
                  <Badge tone={t.status === "COMPLETED" ? "green" : t.status === "REVIEW" ? "amber" : "neutral"}>{t.status}</Badge>
                </Td>
                <Td>
                  <ActionButton action={deleteTranslation} fields={{ id: t.id }} variant="ghost">✕</ActionButton>
                </Td>
              </tr>
            ))}
            {!translations.length && (
              <tr>
                <Td colSpan={5} className="py-6 text-center text-ink-500">No translations added yet.</Td>
              </tr>
            )}
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Add / edit translation" />
          <ActionForm action={saveTranslation} className="space-y-3 p-5" onSuccessReset>
            <div className="grid gap-3 sm:grid-cols-2">
              <FSelect name="languageCode" label="Language" options={progress.map((l) => ({ value: l.code, label: `${l.name} (${l.code})` }))} defaultValue={progress[0]?.code ?? "en"} />
              <FSelect name="namespace" label="Namespace" options={i18n.TRANSLATION_NAMESPACES.map((n) => ({ value: n, label: n }))} defaultValue="ui" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="entityId" label="Entity ID / slug" defaultValue="global" hint="global, page slug, or item ID" />
              <FInput name="field" label="Key / field" required placeholder="e.g. header.join or seoTitle" />
            </div>
            <FTextarea name="value" label="Translated text" rows={3} required />
            <FSelect name="status" label="Translation status" defaultValue="COMPLETED" options={i18n.TRANSLATION_STATUSES.map((st) => ({ value: st, label: st }))} />
            <FCheckbox name="isMachine" label="Machine-translated (mark for human review)" />
            <Submit size="sm">Save translation</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
