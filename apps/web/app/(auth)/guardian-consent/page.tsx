import { EyeOff, Lock, ShieldCheck } from "lucide-react";
import { ActionForm, Submit } from "@/components/form";
import { AuthTitle } from "@/components/auth";
import { guardianConsentAction } from "@/app/actions/auth";

export const metadata = { title: "Guardian consent", robots: { index: false } };

const PROMISES = [
  [EyeOff, "Their profile stays private and never appears in public search."],
  [Lock, "Their contact details are never published."],
  [ShieldCheck, "Adults cannot send them private requests."],
] as const;

/** Consent is given with an explicit POST (not on link open), so email scanners can't trigger it. */
export default async function GuardianConsent({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <>
      <AuthTitle kicker="For parents and guardians" title="Guardian consent" body="By confirming, you consent to the young person taking part in YSB programmes and in-person events." />
      <ul className="mb-8 space-y-3 rounded-[var(--radius-panel)] bg-mist p-6">
        {PROMISES.map(([I, t]) => (
          <li key={t} className="flex gap-3 text-small text-ink-800">
            <I className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
            {t}
          </li>
        ))}
      </ul>
      <ActionForm action={guardianConsentAction} hideSuccess={false}>
        <input type="hidden" name="token" value={token} />
        <Submit size="lg" className="w-full">
          I give consent
        </Submit>
      </ActionForm>
      <p className="mt-4 text-center text-meta text-ink-500">Questions first? Email the safeguarding team from the Contact page.</p>
    </>
  );
}
