import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@ysb/ui";
import { ActionForm, FInput, FPassword, Submit } from "@/components/form";
import { AuthSwitch, AuthTitle } from "@/components/auth";
import { loginAction } from "@/app/actions/auth";
import { getActor } from "@/lib/session";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  if (await getActor()) redirect(sp.next?.startsWith("/") ? sp.next : "/dashboard");
  return (
    <>
      <AuthTitle title="Welcome back" body="Log in to your Youth Startup Bangladesh account." />
      {sp.reset && (
        <Alert tone="success" className="mb-6">
          Password updated. Log in with your new password.
        </Alert>
      )}
      <ActionForm action={loginAction} className="space-y-5">
        <input type="hidden" name="next" value={sp.next ?? ""} />
        <FInput name="email" label="Email" type="email" autoComplete="email" required autoFocus />
        <div>
          <FPassword name="password" label="Password" autoComplete="current-password" required />
          <div className="mt-2 flex justify-end">
            <Link href="/forgot-password" className="text-small font-medium text-brand-700 link-underline">
              Forgot password?
            </Link>
          </div>
        </div>
        <Submit size="lg" className="w-full" pendingText="Logging in…">
          Log in
        </Submit>
      </ActionForm>
      <AuthSwitch prompt="New to YSB?" href="/register" label="Create a free account" />
    </>
  );
}
