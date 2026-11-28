import Link from "next/link";
import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone, ShieldAlert } from "lucide-react";
import { settings } from "@ysb/core";
import { cn } from "@ysb/ui";
import { ActionForm, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { submitContact } from "@/app/actions/site";

export const metadata: Metadata = { title: "Contact", description: "Partnerships, campus clubs, media and member support." };
const TYPES = [
  ["GENERAL", "General inquiry"],
  ["PARTNERSHIP", "Partnership"],
  ["CAMPUS_CLUB", "Campus club"],
  ["MEDIA", "Media"],
  ["MEMBER_SUPPORT", "Member support"],
  ["SAFEGUARDING", "Safeguarding concern"],
] as const;

export default async function Contact({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const sp = await searchParams;
  const c = await settings.getSetting("contact");
  const type = TYPES.some(([v]) => v === sp.type) ? sp.type! : "GENERAL";
  const details = [
    c.email && { icon: Mail, label: "Email", value: <a href={`mailto:${c.email}`} className="link-underline hover:text-brand-800">{c.email}</a> },
    c.phone && { icon: Phone, label: "Phone", value: <a href={`tel:${c.phone.replace(/\s+/g, "")}`} className="link-underline hover:text-brand-800">{c.phone}</a> },
    c.address && { icon: MapPin, label: "National Secretariat", value: c.address },
    c.responseTime && { icon: Clock, label: "Response time", value: c.responseTime },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: React.ReactNode }[];

  return (
    <>
      <PageHeader eyebrow="Contact" title="Talk to the YSB team" body="Partnerships, campus clubs, media and member support. Choose a topic so your message reaches the right person." crumbs={[{ label: "Contact" }]}>
        <nav aria-label="Topics" className="flex flex-wrap gap-2">
          {TYPES.filter(([v]) => v !== "GENERAL").map(([v, l]) => (
            <Link key={v} href={`/contact?type=${v}#message`} scroll={false} aria-current={type === v ? "true" : undefined} className={cn("inline-flex h-9 items-center rounded-full border px-4 text-small font-medium transition-colors", type === v ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200 bg-white text-ink-800 hover:border-brand-300 hover:text-brand-800")}>
              {l}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <div className="container-page grid grid-cols-1 gap-12 py-12 lg:grid-cols-12 lg:gap-16 lg:py-16">
        <section id="message" aria-labelledby="msg-h" className="scroll-mt-28 lg:col-span-7">
          <h2 id="msg-h" className="title mb-6">
            Send a message
          </h2>
          <ActionForm action={submitContact} className="space-y-5" onSuccessReset key={type}>
            <FSelect name="type" label="Topic" required defaultValue={type} options={TYPES.map(([value, label]) => ({ value, label }))} />
            <div className="grid gap-5 sm:grid-cols-2">
              <FInput name="name" label="Your name" required autoComplete="name" />
              <FInput name="email" label="Email" type="email" required autoComplete="email" />
              <FInput name="phone" label="Phone" hint="Optional" autoComplete="tel" />
              <FInput name="organisation" label="Organisation" hint="Optional" autoComplete="organization" />
            </div>
            <FInput name="subject" label="Subject" required />
            <FTextarea name="message" label="Message" required rows={6} />
            <div className="hidden" aria-hidden>
              <label>
                Website <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Submit size="lg">Send message</Submit>
              <p className="text-meta text-ink-500">We use your details only to reply to this message.</p>
            </div>
          </ActionForm>
        </section>
        <aside className="lg:col-span-5">
          <div className="space-y-6 lg:sticky lg:top-28">
            {details.length > 0 && (
              <ul className="divide-y divide-ink-200 border-y border-ink-200">
                {details.map(({ icon: I, label, value }) => (
                  <li key={label} className="flex gap-4 py-5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mist text-brand-700">
                      <I className="size-[18px]" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-meta font-semibold tracking-wide text-ink-500 uppercase">{label}</p>
                      <p className="mt-1 text-body break-words text-ink-900">{value}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="rounded-[var(--radius-panel)] border border-mustard-200 bg-mustard-50 p-6">
              <p className="flex items-center gap-2 text-small font-semibold text-mustard-800">
                <ShieldAlert className="size-4" aria-hidden /> Safeguarding concern?
              </p>
              <p className="mt-2 text-small text-ink-800">
                Reports go to our designated safeguarding lead{c.safeguardingEmail ? <> at <a href={`mailto:${c.safeguardingEmail}`} className="font-medium link-underline">{c.safeguardingEmail}</a></> : ""}. If a child is in immediate danger, call emergency services on 999 first.
              </p>
              {type !== "SAFEGUARDING" && (
                <Link href="/contact?type=SAFEGUARDING#message" scroll={false} className="mt-3 inline-block text-small font-semibold text-mustard-800 link-underline">
                  Report a concern
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
