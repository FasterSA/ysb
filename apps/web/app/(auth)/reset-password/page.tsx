import { ActionForm, FPassword, Submit } from "@/components/form";
import { AuthSwitch, AuthTitle } from "@/components/auth";
import { resetAction } from "@/app/actions/auth";

export const metadata = { title: "Choose a new password" };
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <>
      <AuthTitle title="Choose a new password" body="Use at least 8 characters. You'll be signed out of other devices." />
      <ActionForm action={resetAction} className="space-y-5">
        <input type="hidden" name="token" value={token} />
        <FPassword name="password" label="New password" autoComplete="new-password" required autoFocus hint="At least 8 characters." />
        <Submit size="lg" className="w-full" pendingText="Updating…">
          Update password
        </Submit>
      </ActionForm>
      <AuthSwitch prompt="Link expired?" href="/forgot-password" label="Request a new one" />
    </>
  );
}
