import { prisma } from "@ysb/db";
import { emailConfigured, settings, storageMode } from "@ysb/core";
import { Badge, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { saveSettings } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Settings" };
export default async function Settings() {
  await requireAdmin("settings.manage");
  const [s, media, dbOk] = await Promise.all([settings.getAllSettings(), prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } }), prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false)]);
  const mediaOpts = media.map((m) => ({ value: m.key, label: m.alt || m.fileName }));
  const Section = ({ id, title, children, bools = [] }: { id: string; title: string; children: React.ReactNode; bools?: string[] }) => (
    <Card>
      <CardHeader title={title} />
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
      <PageTitle title="Website & platform settings" description="All changes are audit-logged." />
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
        <Section id="seo" title="SEO defaults">
          <FInput name="defaultTitle" label="Default title" defaultValue={s.seo.defaultTitle} />
          <FTextarea name="defaultDescription" label="Default description" defaultValue={s.seo.defaultDescription} rows={2} />
          <FSelect name="ogImageKey" label="Default Open Graph image" placeholder="None" options={mediaOpts} defaultValue={s.seo.ogImageKey} />
        </Section>
        <Section id="registration" title="Membership & registration" bools={["open", "allowMinors", "investorDiscovery"]}>
          <FCheckbox name="open" label="Open public registration" defaultChecked={s.registration.open} />
          <FCheckbox name="allowMinors" label="Allow school-level (under 18) members" description="Applies guardian consent and privacy-by-default" defaultChecked={s.registration.allowMinors} />
          <FCheckbox name="investorDiscovery" label="Investor discovery" description="Verified businesses can opt in" defaultChecked={s.registration.investorDiscovery} />
        </Section>
        <Section id="site" title="Site & maintenance" bools={["maintenanceMode", "directMessaging"]}>
          <FSelect name="defaultLanguage" label="Default language" options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা (navigation)" }]} defaultValue={s.site.defaultLanguage} />
          <FCheckbox name="maintenanceMode" label="Maintenance mode" description="Public site shows a maintenance page to non-staff." defaultChecked={s.site.maintenanceMode} />
          <FTextarea name="maintenanceMessage" label="Maintenance message" defaultValue={s.site.maintenanceMessage} rows={2} />
          <FCheckbox name="directMessaging" label="Direct messaging (beta) — off for MVP" description="Requires message requests, block/report and rate limits before enabling." defaultChecked={s.site.directMessaging} />
        </Section>
        <Section id="privacy" title="Privacy" bools={["minorsPrivateByDefault", "showMemberCounts"]}>
          <FCheckbox name="minorsPrivateByDefault" label="Members under 18 are private by default (always enforced)" defaultChecked={s.privacy.minorsPrivateByDefault} />
          <FCheckbox name="showMemberCounts" label="Show live member counts on the website" defaultChecked={s.privacy.showMemberCounts} />
        </Section>
        <Section id="security" title="Security & notifications" bools={["requireAdmin2fa"]}>
          <FCheckbox name="requireAdmin2fa" label="Require 2FA for administrators" defaultChecked={s.security.requireAdmin2fa} />
        </Section>
        <Card>
          <CardHeader title="Integrations" />
          <ul className="divide-y divide-ink-100 text-sm">
            <li className="flex justify-between px-5 py-3">Database (PostgreSQL) {dbOk ? <Badge tone="green">Connected</Badge> : <Badge tone="red">Error</Badge>}</li>
            <li className="flex justify-between px-5 py-3">Email (SMTP) {emailConfigured() ? <Badge tone="green">Configured</Badge> : <Badge tone="amber">Not configured</Badge>}</li>
            <li className="flex justify-between px-5 py-3">File storage {storageMode() === "s3" ? <Badge tone="green">S3-compatible</Badge> : <Badge tone="amber">Local disk</Badge>}</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
