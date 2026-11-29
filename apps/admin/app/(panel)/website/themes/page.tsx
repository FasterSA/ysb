import { prisma } from "@ysb/db";
import { themes } from "@ysb/core";
import { Alert, Badge, Card, CardHeader, EmptyState, PageTitle, fmtDateTime } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { activateTheme, deactivateTheme, deleteTheme, duplicateTheme, rollbackTheme, saveTheme, scheduleTheme } from "@/app/actions/cms";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Design system & themes" };

export default async function ThemesPage() {
  const actor = await requireAdmin("settings.website");
  const canCustomCss = actor.permissions.has("settings.manage");
  const list = await themes.listThemes(actor);
  const revisionsByTheme = new Map<string, Awaited<ReturnType<typeof prisma.themeRevision.findMany>>>();
  for (const th of list) {
    revisionsByTheme.set(th.id, await themes.listThemeRevisions(actor, th.id));
  }
  const now = new Date(Date.now() + 6 * 3600_000 + 120_000).toISOString().slice(0, 16);

  return (
    <>
      <PageTitle
        title="Design system & themes"
        description="Manage light, dark, and custom themes for the public website and member dashboard. Supports design presets, scheduling, revision history, and rollback."
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          {list.length ? (
            list.map((th) => {
              const t = { ...themes.DEFAULT_THEME_TOKENS, ...((th.tokens as Partial<themes.ThemeTokens>) ?? {}) };
              const revs = revisionsByTheme.get(th.id) ?? [];
              return (
                <details key={th.id} open={th.isActive} className="rounded-[var(--radius-card)] border border-ink-200 bg-white">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="size-4 rounded-full border border-ink-200" style={{ background: t.primaryColor }} aria-hidden />
                    <span className="size-4 rounded-full border border-ink-200" style={{ background: t.secondaryColor }} aria-hidden />
                    <span className="font-medium">{th.name}</span>
                    <Badge tone={th.scope === "dashboard" ? "navy" : "outline"}>{th.scope === "dashboard" ? "Dashboard" : "Public website"}</Badge>
                    <Badge>{th.mode}</Badge>
                    {th.isActive && <Badge tone="green">Active</Badge>}
                    {th.scheduledAt && <Badge tone="amber">Scheduled: {fmtDateTime(th.scheduledAt)}</Badge>}
                    <span className="ml-auto text-xs text-ink-500">{th._count.revisions} revisions</span>
                  </summary>

                  <div className="space-y-5 border-t border-ink-100 p-5">
                    <div className="flex flex-wrap gap-2">
                      {!th.isActive ? (
                        <ActionButton action={activateTheme} fields={{ id: th.id }} variant="primary" confirm={`Activate “${th.name}” on the ${th.scope} site now?`} confirmLabel="Activate">
                          Activate theme
                        </ActionButton>
                      ) : (
                        <ActionButton action={deactivateTheme} fields={{ id: th.id }} variant="outline" confirm="Deactivate this theme and revert to the built-in default?" confirmLabel="Revert">
                          Revert to built-in default
                        </ActionButton>
                      )}
                      <ActionButton action={duplicateTheme} fields={{ id: th.id }} variant="outline">
                        Duplicate
                      </ActionButton>
                      {!th.isActive && !th.isDefault && (
                        <ActionButton action={deleteTheme} fields={{ id: th.id }} variant="danger" confirm={`Delete theme “${th.name}”?`} confirmLabel="Delete">
                          Delete
                        </ActionButton>
                      )}
                    </div>

                    <ActionForm action={saveTheme} className="space-y-4">
                      <input type="hidden" name="id" value={th.id} />
                      <input type="hidden" name="scope" value={th.scope} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <FInput name="name" label="Theme name" defaultValue={th.name} required />
                        <FSelect name="mode" label="Mode" defaultValue={th.mode} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
                      </div>
                      <FInput name="description" label="Description" defaultValue={th.description ?? ""} />

                      <div className="grid gap-3 sm:grid-cols-3">
                        <FInput name="primaryColor" label="Primary colour" defaultValue={t.primaryColor} pattern="#[0-9a-fA-F]{6}" />
                        <FInput name="secondaryColor" label="Secondary / mustard" defaultValue={t.secondaryColor} pattern="#[0-9a-fA-F]{6}" />
                        <FInput name="accentColor" label="Accent / signal" defaultValue={t.accentColor} pattern="#[0-9a-fA-F]{6}" />
                        <FInput name="backgroundColor" label="Page background" defaultValue={t.backgroundColor} pattern="#[0-9a-fA-F]{6}" />
                        <FInput name="surfaceColor" label="Surface / mist" defaultValue={t.surfaceColor} pattern="#[0-9a-fA-F]{6}" />
                        <FInput name="textColor" label="Primary text" defaultValue={t.textColor} pattern="#[0-9a-fA-F]{6}" />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <FSelect name="headingFont" label="Heading font" defaultValue={t.headingFont} options={[{ value: "anek", label: "Anek Bangla" }, { value: "hind", label: "Hind Siliguri" }, { value: "inter", label: "Inter" }]} />
                        <FSelect name="bodyFont" label="Body font" defaultValue={t.bodyFont} options={[{ value: "hind", label: "Hind Siliguri" }, { value: "inter", label: "Inter" }]} />
                        <FSelect name="borderRadius" label="Corner radius" defaultValue={t.borderRadius} options={[{ value: "sharp", label: "Sharp (2px)" }, { value: "default", label: "Default (8px)" }, { value: "rounded", label: "Rounded (12px)" }, { value: "pill", label: "Pill controls" }]} />
                        <FSelect name="containerWidth" label="Container width" defaultValue={t.containerWidth} options={[{ value: "narrow", label: "Narrow (1120px)" }, { value: "default", label: "Default (1280px)" }, { value: "wide", label: "Wide (1440px)" }]} />
                        <FSelect name="shadowStyle" label="Shadow style" defaultValue={t.shadowStyle} options={[{ value: "subtle", label: "Subtle" }, { value: "default", label: "Default" }, { value: "elevated", label: "Elevated" }]} />
                        <FSelect name="spacingScale" label="Spacing scale" defaultValue={t.spacingScale} options={[{ value: "compact", label: "Compact" }, { value: "default", label: "Default" }, { value: "relaxed", label: "Relaxed" }]} />
                      </div>

                      {canCustomCss ? (
                        <FTextarea
                          name="customCss"
                          label="Restricted Custom CSS (Platform Admins only)"
                          defaultValue={th.customCss ?? ""}
                          rows={4}
                          hint="Validated server-side. @import, external URLs, scripts and expressions are blocked. Saved in revision history for rollback."
                        />
                      ) : (
                        <Alert tone="info">Custom CSS requires the Platform settings (`settings.manage`) permission.</Alert>
                      )}

                      <Submit size="sm">Save theme tokens</Submit>
                    </ActionForm>

                    <ActionForm action={scheduleTheme} className="flex flex-wrap items-end gap-2 border-t border-ink-100 pt-4">
                      <input type="hidden" name="id" value={th.id} />
                      <FInput name="scheduledAt" type="datetime-local" label="Schedule automatic activation (Bangladesh time)" min={now} className="min-w-56 flex-1" />
                      <Submit size="sm" variant="outline">Schedule</Submit>
                    </ActionForm>

                    {revs.length > 0 && (
                      <div className="border-t border-ink-100 pt-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Theme history & rollback</p>
                        <ul className="divide-y divide-ink-100 rounded-lg border border-ink-100 text-xs">
                          {revs.slice(0, 6).map((rev) => (
                            <li key={rev.id} className="flex items-center justify-between gap-2 px-3 py-2">
                              <span>
                                <strong>{rev.label}</strong> · {fmtDateTime(rev.createdAt)}
                              </span>
                              <ActionButton action={rollbackTheme} fields={{ revisionId: rev.id }} variant="ghost" confirm="Roll back theme tokens to this snapshot?" confirmLabel="Rollback">
                                Rollback
                              </ActionButton>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              );
            })
          ) : (
            <EmptyState title="Using built-in YSB design system" body="Create a theme from one of the presets on the right to customize colours, fonts, dark mode, or member dashboard styling." />
          )}
        </div>

        <Card className="h-fit">
          <CardHeader title="Create theme from preset" description="Start from a curated preset and customize any token." />
          <ActionForm action={saveTheme} className="space-y-3 p-5" onSuccessReset>
            <FInput name="name" label="Theme name" required placeholder="e.g. National Summit 2027" />
            <FSelect
              name="preset"
              label="Starting preset"
              defaultValue="ysb-default"
              options={Object.entries(themes.THEME_PRESETS).map(([value, p]) => ({ value, label: `${p.name} — ${p.mode}` }))}
            />
            <FSelect
              name="scope"
              label="Applies to"
              defaultValue="public"
              options={[
                { value: "public", label: "Public website" },
                { value: "dashboard", label: "Member dashboard" },
              ]}
            />
            <FInput name="description" label="Notes" placeholder="Optional description" />
            <Submit size="sm">Create theme</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
