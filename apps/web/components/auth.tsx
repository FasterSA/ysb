import Link from "next/link";

/** Title block used at the top of each sign-in / registration / recovery page. */
export function AuthTitle({ title, body, kicker }: { title: string; body?: React.ReactNode; kicker?: string }) {
  return (
    <div className="mb-8">
      {kicker && <p className="kicker mb-3">{kicker}</p>}
      <h1 className="display-3 !text-[2rem]">{title}</h1>
      {body && <p className="mt-3 text-body text-ink-600">{body}</p>}
    </div>
  );
}

/** Footer line under an auth form ("New to YSB? Create an account"). */
export function AuthSwitch({ prompt, href, label }: { prompt: string; href: string; label: string }) {
  return (
    <p className="mt-8 border-t border-ink-200 pt-6 text-center text-small text-ink-600">
      {prompt}{" "}
      <Link href={href} className="font-semibold text-brand-700 link-underline">
        {label}
      </Link>
    </p>
  );
}

/** Centered status block for one-shot pages (email verified, consent given…). */
export function AuthStatus({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-mist">{icon}</span>
      <h1 className="display-3 mt-6 !text-[2rem]">{title}</h1>
      <p className="mx-auto mt-3 max-w-sm text-body text-ink-600">{body}</p>
      {children && <div className="mt-8">{children}</div>}
    </div>
  );
}
