import Link from "next/link";
import { ArrowLeft, BadgeCheck, GraduationCap, Handshake } from "lucide-react";
import { settings } from "@ysb/core";
import { Logo, LogoMark } from "@ysb/ui";
import { mediaUrl } from "@/lib/media";

const POINTS = [
  [BadgeCheck, "A founder profile people can trust", "List your venture and apply for verification so partners know it's real."],
  [Handshake, "Mentors who give their time", "Ask experienced operators for help with the problem you're stuck on."],
  [GraduationCap, "Your campus, connected", "Join your club's events and Startup Markets, wherever you study."],
] as const;

/**
 * Sign-in, registration and account-recovery pages. A forest brand panel sits beside the form on
 * wide screens; on phones the form comes first under a slim logo bar.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const org = await settings.getSetting("organisation");
  const logo = mediaUrl(org.logoKey);
  return (
    <div className="site grid grid-cols-1 min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="on-dark relative hidden overflow-hidden bg-forest text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-40 size-[34rem] rounded-full border border-white/[0.06]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 size-[20rem] rounded-full border border-mustard-300/20" />
        <div className="relative flex flex-1 flex-col px-12 py-10 xl:px-16">
          <Link href="/" className="inline-flex w-fit items-center gap-3 rounded-lg">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-9 rounded-lg bg-white object-contain" />
            ) : (
              <LogoMark size={36} inverted />
            )}
            <span className="font-display text-[1.125rem] font-semibold" style={{ fontStretch: "92%" }}>
              {org.name}
            </span>
          </Link>
          <div className="my-auto max-w-md py-16">
            <p className="display-2">Where young ideas become ventures.</p>
            <ul className="mt-10 space-y-6">
              {POINTS.map(([I, t, d]) => (
                <li key={t} className="flex gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-mustard-300">
                    <I className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">{t}</p>
                    <p className="mt-1 text-small text-white/70">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-meta text-white/55">Free for young people in all 64 districts. Members under 18 are never listed publicly.</p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col bg-paper">
        <header className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8 lg:h-20 lg:px-12">
          <Link href="/" className="lg:hidden">
            <Logo name={org.name} src={logo} />
          </Link>
          <Link href="/" className="ml-auto inline-flex items-center gap-1.5 text-small font-medium text-ink-600 transition-colors hover:text-ink-900">
            <ArrowLeft className="size-4" aria-hidden /> Back to site
          </Link>
        </header>
        <main id="main" className="flex flex-1 justify-center px-5 pt-6 pb-16 sm:px-8 lg:items-center lg:pt-0">
          <div className="w-full max-w-[28rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
