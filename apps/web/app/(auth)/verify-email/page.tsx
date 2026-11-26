import { CircleAlert, MailCheck } from "lucide-react";
import { auth, AppError } from "@ysb/core";
import { ButtonLink } from "@ysb/ui";
import { AuthStatus } from "@/components/auth";

export const metadata = { title: "Verify email" };
export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  let ok = false;
  let msg = "";
  try {
    await auth.verifyEmail(token);
    ok = true;
  } catch (e) {
    msg = e instanceof AppError ? e.message : "Verification failed";
  }
  return ok ? (
    <AuthStatus icon={<MailCheck className="size-6 text-brand-700" aria-hidden />} title="Email verified" body="Thanks. Your account is active and you can now use every part of YSB.">
      <ButtonLink href="/dashboard" size="lg" className="w-full sm:w-auto">
        Go to your dashboard
      </ButtonLink>
    </AuthStatus>
  ) : (
    <AuthStatus icon={<CircleAlert className="size-6 text-signal" aria-hidden />} title="We couldn't verify your email" body={`${msg.replace(/\.$/, "")}. Verification links expire, so you may need a new one from your dashboard.`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <ButtonLink href="/dashboard" size="lg">
          Go to your dashboard
        </ButtonLink>
        <ButtonLink href="/contact?type=MEMBER_SUPPORT" variant="outline" size="lg">
          Contact support
        </ButtonLink>
      </div>
    </AuthStatus>
  );
}
