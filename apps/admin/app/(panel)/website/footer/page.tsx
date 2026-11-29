import Link from "next/link";
import { prisma } from "@ysb/db";
import { cms, env, settings } from "@ysb/core";
import { Badge, ButtonLink, Card, CardHeader, PageTitle, Table, Td, fmtDate } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { saveSettings } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Footer & newsletter" };

export default async function FooterManagement() {
  const actor = await requireAdmin("settings.website");
  const [s, media, subscribers] = await Promise.all([
    settings.getAllSettings(),
    prisma.mediaAsset.findMany({ where: { mimeType: { startsWith: "image/" } }, orderBy: { createdAt: "desc" } }),
    cms.listNewsletterSubscribers(actor),
  ]);
  const mediaOpts = media.map((m) => ({ value: m.key, label: m.alt || m.fileName }));

  return (
    <>
      <PageTitle
        title="Footer & newsletter"
        description="Manage footer logo, color style, column titles, newsletter signup, copyright line, and contact details."
        actions={
          <div className="flex gap-2">
            <ButtonLink href="/content/navigation" size="sm" variant="outline">
              Edit footer link columns
            </ButtonLink>
            <a href={env.appUrl} target="_blank" rel="noopener" className="inline-flex h-8 items-center rounded-lg border border-ink-300 bg-white px-3 text-xs font-medium hover:bg-ink-50">
              View live site ↗
            </a>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Footer appearance, columns & newsletter" />
          <ActionForm action={saveSettings} className="space-y-3 p-5">
            <input type="hidden" name="section" value="footer" />
            {["showSocial", "showNewsletter"].map((b) => (
              <input key={b} type="hidden" name="__bool" value={b} />
            ))}
            <FSelect
              name="style"
              label="Footer surface style"
              defaultValue={s.footer.style}
              options={[
                { value: "forest", label: "Deep forest green (default)" },
                { value: "navy", label: "Dark navy slate" },
                { value: "light", label: "Light mist surface" },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <FInput name="col1Title" label="Column 1 heading" defaultValue={s.footer.col1Title} />
              <FInput name="col2Title" label="Column 2 heading" defaultValue={s.footer.col2Title} />
              <FInput name="col3Title" label="Column 3 heading" defaultValue={s.footer.col3Title} />
            </div>
            <FInput name="copyright" label="Copyright line" defaultValue={s.footer.copyright} hint="{year} is replaced with the current year." />
            <FInput name="note" label="Right-side footer note" defaultValue={s.footer.note} />
            <div className="space-y-2 border-t border-ink-100 pt-3">
              <FCheckbox name="showSocial" label="Show social media icons" defaultChecked={s.footer.showSocial} />
              <FCheckbox name="showNewsletter" label="Show newsletter subscription form in footer" defaultChecked={s.footer.showNewsletter} />
            </div>
            <FInput name="newsletterTitle" label="Newsletter heading" defaultValue={s.footer.newsletterTitle} />
            <FTextarea name="newsletterDescription" label="Newsletter description" defaultValue={s.footer.newsletterDescription} rows={2} />
            <Submit size="sm">Save footer settings</Submit>
          </ActionForm>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Footer logo & description" />
            <ActionForm action={saveSettings} className="space-y-3 p-5">
              <input type="hidden" name="section" value="organisation" />
              <FSelect name="footerLogoKey" label="Footer logo variant" placeholder="Use default logo" options={mediaOpts} defaultValue={s.organisation.footerLogoKey} />
              <FTextarea name="description" label="Footer organisation summary" defaultValue={s.organisation.description} rows={3} />
              <Submit size="sm">Save footer identity</Submit>
            </ActionForm>
          </Card>

          <Card>
            <CardHeader
              title="Newsletter subscribers"
              description={`${subscribers.filter((x) => x.status === "SUBSCRIBED").length} active subscribers`}
            />
            <Table head={["Email", "Source", "Status", "Joined"]}>
              {subscribers.slice(0, 15).map((sub) => (
                <tr key={sub.id}>
                  <Td className="font-medium">{sub.email}</Td>
                  <Td className="text-xs text-ink-500">{sub.source}</Td>
                  <Td>
                    <Badge tone={sub.status === "SUBSCRIBED" ? "green" : "neutral"}>{sub.status}</Badge>
                  </Td>
                  <Td className="text-xs text-ink-500">{fmtDate(sub.createdAt)}</Td>
                </tr>
              ))}
              {!subscribers.length && (
                <tr>
                  <Td colSpan={4} className="py-6 text-center text-ink-500">
                    No subscribers yet. Visitors can subscribe from the footer or a Newsletter CMS section.
                  </Td>
                </tr>
              )}
            </Table>
          </Card>
        </div>
      </div>

      <p className="mt-4 text-xs text-ink-500">
        Contact email, phone, address and social links are managed in{" "}
        <Link href="/settings" className="font-medium text-brand-700 underline">
          Platform Settings
        </Link>
        .
      </p>
    </>
  );
}
