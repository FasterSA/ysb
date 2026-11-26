import { CircleX } from "lucide-react";
import { events } from "@ysb/core";
import { ButtonLink, LogoMark, VerifiedMark, fmtDate } from "@ysb/ui";
import { Breadcrumbs } from "@/components/site";

export const metadata = { title: "Certificate verification", robots: { index: false } };

/** Public certificate verification (code printed on every certificate). */
export default async function VerifyCert({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = await events.verifyCertificate(code);
  const valid = !!c && !c.revokedAt;
  return (
    <section className="bg-mist">
      <div className="container-page py-10 lg:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Certificate verification" }]} />
        <div className="mx-auto max-w-2xl">
          {valid ? (
            <div className="relative overflow-hidden rounded-[var(--radius-panel)] border border-ink-200 bg-white p-8 shadow-[var(--shadow-lift)] sm:p-12">
              <div aria-hidden className="absolute inset-3 rounded-[14px] border border-brand-100" />
              <div className="relative text-center">
                <LogoMark size={40} className="mx-auto" />
                <p className="kicker mt-6">Youth Startup Bangladesh</p>
                <h1 className="display-3 mt-2">This certificate is valid</h1>
                <p className="statement mx-auto mt-8 max-w-[28ch] text-ink-900">{c.title}</p>
                <p className="mt-3 text-body text-ink-600">
                  Awarded to <span className="font-semibold text-ink-900">{c.user.profile?.fullName}</span>
                </p>
                <dl className="mx-auto mt-10 grid max-w-md grid-cols-2 gap-6 border-t border-ink-200 pt-6 text-left">
                  <div>
                    <dt className="text-meta font-semibold tracking-wide text-ink-500 uppercase">Issued</dt>
                    <dd className="mt-1 text-small font-medium">{fmtDate(c.issuedAt, { day: "numeric", month: "long", year: "numeric" })}</dd>
                  </div>
                  <div>
                    <dt className="text-meta font-semibold tracking-wide text-ink-500 uppercase">Code</dt>
                    <dd className="mt-1 font-mono text-small font-medium">{c.code}</dd>
                  </div>
                </dl>
                <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-meta font-semibold text-brand-800">
                  <VerifiedMark className="size-4" /> Verified against YSB records
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[var(--radius-panel)] border border-ink-200 bg-white px-8 py-14 text-center">
              <CircleX className="mx-auto size-10 text-ink-400" aria-hidden />
              <h1 className="display-3 mt-5">{c?.revokedAt ? "This certificate was revoked" : "Certificate not found"}</h1>
              <p className="mx-auto mt-3 max-w-md text-body text-ink-600">
                {c?.revokedAt ? "This code matched a YSB certificate that has since been revoked." : <>The code <span className="font-mono text-ink-900">{code.slice(0, 40)}</span> doesn&apos;t match a YSB certificate. Check it against the code printed on the certificate.</>}
              </p>
              <ButtonLink href="/contact?type=MEMBER_SUPPORT" variant="outline" size="lg" className="mt-8">
                Contact support
              </ButtonLink>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
