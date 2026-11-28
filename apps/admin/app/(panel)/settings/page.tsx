import { redirect } from "next/navigation";
import { prisma } from "@ysb/db";
import { emailConfigured, settings, storageMode, type SettingKey } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { saveSettings } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Settings" };
export default async function Settings() {
  const actor = await requireAdmin();
  if (!actor.permissions.has("settings.website") && !actor.permissions.has("settings.manage")) redirect("/?denied=settings.manage");
  const [s, media, dbOk] = await Promise.all([settings.getAllSettings(), prisma.mediaAsset.findMany({ where: { mimeType: { startsWith: "image/" } }, orderBy: { createdAt: "desc" } }), prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false)]);
  const mediaOpts = media.map((m) => ({ value: m.key, label: m.alt || m.fileName }));
  const platform = actor.permissions.has("settings.manage");
  const Section = ({ id, title, description, children, bools = [] }: { id: SettingKey; title: string; description?: string; children: React.ReactNode; bools?: string[] }) =>
    !settings.canEditSetting(actor, id) ? null : (
    <Card>
      <CardHeader title={title} description={description} />
      <ActionForm action={saveSettings} className="space-y-3 p-5">
        <input type="hidden" name="section" value={id} />
        {bools.map((b) => <input key={b} type="hidden" name="__bool" value={b} />)}
        {children}
        <Submit size="sm">Save</Submit>
      </ActionForm>
    </Card>
  );
  return (
    <>
      <PageTitle title={platform ? "Website & platform settings" : "Website settings"} description="All changes are audit-logged. Website settings need the Website settings permission; registration, privacy and security need Platform settings." />
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-ink-500 uppercase">Website</h2>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section id="organisation" title="Organisation">
          <FInput name="name" label="Organisation name" defaultValue={s.organisation.name} />
          <FInput name="shortName" label="Short name" defaultValue={s.organisation.shortName} />
          <FInput name="tagline" label="Tagline" defaultValue={s.organisation.tagline} />
          <FTextarea name="description" label="Footer description" defaultValue={s.organisation.description} rows={2} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FInput name="websiteUrl" label="Website URL" defaultValue={s.organisation.websiteUrl} hint="Deployment uses APP_URL" />
            <FInput name="adminUrl" label="Admin URL" defaultValue={s.organisation.adminUrl} hint="Deployment uses ADMIN_URL" />
            <FSelect name="logoKey" label="Logo" placeholder="Default mark" options={mediaOpts} defaultValue={s.organisation.logoKey} />
            <FSelect name="faviconKey" label="Favicon" placeholder="Default" options={mediaOpts} defaultValue={s.organisation.faviconKey} />
          </div>
        </Section>
        <Section id="contact" title="Contact information">
          <FInput name="email" label="Contact email" defaultValue={s.contact.email} />
          <FInput name="phone" label="Phone" defaultValue={s.contact.phone} />
          <FInput name="address" label="Address" defaultValue={s.contact.address} />
          <FInput name="responseTime" label="Response time" defaultValue={s.contact.responseTime} />
          <FInput name="safeguardingEmail" label="Safeguarding lead email" defaultValue={s.contact.safeguardingEmail} />
        </Section>
        <Section id="social" title="Social links">
          {(["facebook", "linkedin", "youtube", "instagram", "x"] as const).map((k) => <FInput key={k} name={k} label={k === "x" ? "X" : k[0].toUpperCase() + k.slice(1)} defaultValue={s.social[k]} />)}
        </Section>
        <Section id="seo" title="SEO defaults" description="Used wherever a page doesn't set its own." bools={["allowIndexing"]}>
          <FInput name="defaultTitle" label="Default title" defaultValue={s.seo.defaultTitle} />
          <FTextarea name="defaultDescription" label="Default description" defaultValue={s.seo.defaultDescription} rows={2} />
          <FSelect name="ogImageKey" label="Default social share image" placeholder="None" options={mediaOpts} defaultValue={s.seo.ogImageKey} />
          <FInput name="xHandle" label="X (Twitter) handle" defaultValue={s.seo.xHandle} placeholder="@youthstartupbd" />
          <FCheckbox name="allowIndexing" label="Allow search engines to index the website" description="Turn off on staging sites. Controls robots.txt and the sitemap." defaultChecked={s.seo.allowIndexing} />
        </Section>
        <Section id="theme" title="Brand theme" description="Defaults match the YSB design. Changes apply across the public website.">
          <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
            <span aria-hidden className="size-10 rounded-lg border border-ink-200" style={{ background: s.theme.brandColor }} />
            <FInput name="brandColor" label="Primary brand colour" defaultValue={s.theme.brandColor} placeholder="#006a4e" hint="6-digit hex. Shades for hovers and tints are generated from it. Check text contrast after changing." pattern="#[0-9a-fA-F]{6}" />
          </div>
          <FSelect name="headingFont" label="Heading font" options={Object.entries(settings.HEADING_FONTS).map(([value, label]) => ({ value, label }))} defaultValue={s.theme.headingFont} hint="All options support Bangla and English." />
        </Section>
        <Section id="header" title="Header" description="Call-to-action button and items in the top bar. Menu links are under Content → Navigation." bools={["showLogin", "showSearch"]}>
          <div className="grid gap-3 sm:grid-cols-2">
            <FInput name="ctaLabel" label="Button label" defaultValue={s.header.ctaLabel} />
            <FInput name="ctaLabelBn" label="Button label (Bangla)" defaultValue={s.header.ctaLabelBn} />
          </div>
          <FInput name="ctaHref" label="Button link" defaultValue={s.header.ctaHref} hint="A path like /register or a full https:// address." />
          <FCheckbox name="showLogin" label="Show “Log in” for signed-out visitors" defaultChecked={s.header.showLogin} />
          <FCheckbox name="showSearch" label="Show search" defaultChecked={s.header.showSearch} />
        </Section>
        <Section id="footer" title="Footer" description="Footer links are under Content → Navigation (Footer menus). The description and tagline come from Organisation." bools={["showSocial"]}>
          <FInput name="copyright" label="Copyright line" defaultValue={s.footer.copyright} hint="{year} is replaced with the current year." />
          <FInput name="note" label="Small note (right side)" defaultValue={s.footer.note} />
          <FCheckbox name="showSocial" label="Show social media links" defaultChecked={s.footer.showSocial} />
        </Section>
        <Section id="site" title="Language & maintenance" bools={["maintenanceMode", "directMessaging", "banglaEnabled"]}>
          <FSelect name="defaultLanguage" label="Default language" options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }]} defaultValue={s.site.defaultLanguage} />
          <FCheckbox name="banglaEnabled" label="Offer the Bangla language switch" description="Navigation, menus and buttons have Bangla labels; page content stays in the language it was written in." defaultChecked={s.site.banglaEnabled} />
          <FCheckbox name="maintenanceMode" label="Maintenance mode" description="Public site shows a maintenance page to non-staff." defaultChecked={s.site.maintenanceMode} />
          <FTextarea name="maintenanceMessage" label="Maintenance message" defaultValue={s.site.maintenanceMessage} rows={2} />
          <FCheckbox name="directMessaging" label="Direct messaging (beta) — off for MVP" description="Requires message requests, block/report and rate limits before enabling." defaultChecked={s.site.directMessaging} />
        </Section>
      </div>
      {platform && <h2 className="mt-10 mb-3 text-sm font-semibold tracking-wide text-ink-500 uppercase">Platform</h2>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Section id="cms" title="Publishing" description="How content goes live." bools={["requireApproval"]}>
          <FCheckbox name="requireApproval" label="Require a reviewer's approval before content goes live" description="Editors and publishers without the Review permission must submit pages, news and stories for review first. Reviewers and publishers with Review can publish directly." defaultChecked={s.cms.requireApproval} />
        </Section>
        <Section id="registration" title="Membership & registration" bools={["open", "allowMinors", "investorDiscovery"]}>
          <FCheckbox name="open" label="Open public registration" defaultChecked={s.registration.open} />
          <FCheckbox name="allowMinors" label="Allow school-level (under 18) members" description="Applies guardian consent and privacy-by-default" defaultChecked={s.registration.allowMinors} />
          <FCheckbox name="investorDiscovery" label="Investor discovery" description="Verified businesses can opt in" defaultChecked={s.registration.investorDiscovery} />
        </Section>
        <Section id="privacy" title="Privacy" bools={["minorsPrivateByDefault", "showMemberCounts"]}>
          <FCheckbox name="minorsPrivateByDefault" label="Members under 18 are private by default (always enforced)" defaultChecked={s.privacy.minorsPrivateByDefault} />
          <FCheckbox name="showMemberCounts" label="Show live member counts on the website" defaultChecked={s.privacy.showMemberCounts} />
        </Section>
        <Section id="security" title="Security & notifications" bools={["requireAdmin2fa"]}>
          <FCheckbox name="requireAdmin2fa" label="Require 2FA for administrators" defaultChecked={s.security.requireAdmin2fa} />
        </Section>
        {platform && <Card>
          <CardHeader title="Integrations" />
          <ul className="divide-y divide-ink-100 text-sm">
            <li className="flex justify-between px-5 py-3">Database (PostgreSQL) {dbOk ? <Badge tone="green">Connected</Badge> : <Badge tone="red">Error</Badge>}</li>
            <li className="flex justify-between px-5 py-3">Email (SMTP) {emailConfigured() ? <Badge tone="green">Configured</Badge> : <Badge tone="amber">Not configured</Badge>}</li>
            <li className="flex justify-between px-5 py-3">File storage {storageMode() === "s3" ? <Badge tone="green">S3-compatible</Badge> : <Badge tone="amber">Local disk</Badge>}</li>
          </ul>
        </Card>}
      </div>
    </>
  );
}
