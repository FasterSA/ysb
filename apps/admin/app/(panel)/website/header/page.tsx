import Link from "next/link";
import { prisma } from "@ysb/db";
import { env, publicUrl, settings } from "@ysb/core";
import { ButtonLink, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, Submit } from "@/components/form";
import { saveSettings } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Header & branding" };

export default async function HeaderManagement() {
  await requireAdmin("settings.website");
  const [s, media] = await Promise.all([
    settings.getAllSettings(),
    prisma.mediaAsset.findMany({ where: { mimeType: { startsWith: "image/" } }, orderBy: { createdAt: "desc" } }),
  ]);
  const mediaOpts = media.map((m) => ({ value: m.key, label: m.alt || m.fileName }));
  const headerLogoUrl = publicUrl(s.organisation.headerLogoKey || s.organisation.logoKey);

  return (
    <>
      <PageTitle
        title="Header & branding"
        description="Control the website logo, mobile logo, header layout, sticky behavior, call-to-action buttons, and top bar visibility."
        actions={
          <div className="flex gap-2">
            <ButtonLink href="/content/navigation" size="sm" variant="outline">
              Edit navigation menus
            </ButtonLink>
            <a href={env.appUrl} target="_blank" rel="noopener" className="inline-flex h-8 items-center rounded-lg border border-ink-300 bg-white px-3 text-xs font-medium hover:bg-ink-50">
              View live site ↗
            </a>
          </div>
        }
      />

      <Card className="mb-6 overflow-hidden">
        <CardHeader title="Live header preview" description="Approximate representation of the current public header bar." />
        <div className="p-5">
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-3.5 ${
              s.header.style === "dark"
                ? "border-white/10 bg-forest text-white"
                : s.header.style === "transparent"
                  ? "border-ink-200/70 bg-white/80 text-ink-900"
                  : "border-ink-200 bg-white text-ink-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {headerLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={headerLogoUrl} alt="" style={{ height: Math.min(48, Number(s.organisation.logoHeight) || 36) }} className="w-auto object-contain" />
              ) : (
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">{s.organisation.shortName}</span>
              )}
              <div>
                <p className="text-sm font-semibold">{s.organisation.name}</p>
                {s.header.showTagline && <p className="text-[11px] opacity-75">{s.organisation.tagline}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs opacity-75">
              <span>Discover ▾</span>
              <span>Programs ▾</span>
              <span>Events</span>
              <span>Stories ▾</span>
              <span>About ▾</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {s.header.showSearch && <span className="rounded-md border border-current/20 px-2 py-1">Search</span>}
              {s.header.showLogin && <span className="px-2 py-1">Log in</span>}
              {s.header.secondaryCtaLabel && <span className="rounded-md border border-current/30 px-2.5 py-1">{s.header.secondaryCtaLabel}</span>}
              {s.header.ctaLabel && <span className="rounded-md bg-brand-600 px-3 py-1.5 font-medium text-white">{s.header.ctaLabel}</span>}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Logos & brand identity" description="Upload images in the Media Library first, then select them here." />
          <ActionForm action={saveSettings} className="space-y-3 p-5">
            <input type="hidden" name="section" value="organisation" />
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="name" label="Website name" defaultValue={s.organisation.name} required />
              <FInput name="shortName" label="Short name" defaultValue={s.organisation.shortName} />
            </div>
            <FInput name="tagline" label="Tagline" defaultValue={s.organisation.tagline} />
            <div className="grid gap-3 sm:grid-cols-2">
              <FSelect name="headerLogoKey" label="Desktop header logo" placeholder="Use default logo" options={mediaOpts} defaultValue={s.organisation.headerLogoKey} />
              <FSelect name="mobileLogoKey" label="Mobile header logo" placeholder="Same as desktop" options={mediaOpts} defaultValue={s.organisation.mobileLogoKey} />
              <FSelect name="logoKey" label="Fallback brand logo" placeholder="Default YSB mark" options={mediaOpts} defaultValue={s.organisation.logoKey} />
              <FSelect name="faviconKey" label="Browser favicon" placeholder="Default icon" options={mediaOpts} defaultValue={s.organisation.faviconKey} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="logoWidth" type="number" min={20} max={240} label="Logo width (px)" defaultValue={String(s.organisation.logoWidth)} />
              <FInput name="logoHeight" type="number" min={20} max={64} label="Logo height (px)" defaultValue={String(s.organisation.logoHeight)} />
            </div>
            <Submit size="sm">Save brand & logos</Submit>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Header layout & actions" description="Configure sticky header, surface style, CTA buttons, and top bar toggles." />
          <ActionForm action={saveSettings} className="space-y-3 p-5">
            <input type="hidden" name="section" value="header" />
            {["sticky", "showLogin", "showSearch", "showTagline", "showSocial"].map((b) => (
              <input key={b} type="hidden" name="__bool" value={b} />
            ))}
            <FSelect
              name="style"
              label="Header style"
              defaultValue={s.header.style}
              options={[
                { value: "solid", label: "Solid white (default)" },
                { value: "transparent", label: "Translucent / glass" },
                { value: "dark", label: "Dark forest" },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="ctaLabel" label="Primary CTA label (EN)" defaultValue={s.header.ctaLabel} />
              <FInput name="ctaLabelBn" label="Primary CTA label (BN)" defaultValue={s.header.ctaLabelBn} />
            </div>
            <FInput name="ctaHref" label="Primary CTA link" defaultValue={s.header.ctaHref} hint="/register or https://…" />
            <div className="grid gap-3 sm:grid-cols-2">
              <FInput name="secondaryCtaLabel" label="Secondary CTA label (optional)" defaultValue={s.header.secondaryCtaLabel} />
              <FInput name="secondaryCtaHref" label="Secondary CTA link" defaultValue={s.header.secondaryCtaHref} />
            </div>
            <div className="space-y-2 pt-2">
              <FCheckbox name="sticky" label="Sticky header (stays pinned while scrolling)" defaultChecked={s.header.sticky} />
              <FCheckbox name="showLogin" label="Show “Log in” button for signed-out visitors" defaultChecked={s.header.showLogin} />
              <FCheckbox name="showSearch" label="Show site search button" defaultChecked={s.header.showSearch} />
              <FCheckbox name="showTagline" label="Show tagline under logo on wide screens" defaultChecked={s.header.showTagline} />
            </div>
            <Submit size="sm">Save header settings</Submit>
          </ActionForm>
        </Card>
      </div>

      <p className="mt-4 text-xs text-ink-500">
        Need to add, nest, or reorder navigation links? Manage them in{" "}
        <Link href="/content/navigation" className="font-medium text-brand-700 underline">
          Website Management → Navigation menus
        </Link>
        .
      </p>
    </>
  );
}
