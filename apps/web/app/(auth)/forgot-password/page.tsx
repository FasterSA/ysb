import { ActionForm, FInput, Submit } from "@/components/form";
import { AuthSwitch, AuthTitle } from "@/components/auth";
import { forgotAction } from "@/app/actions/auth";

export const metadata = { title: "Forgot password" };
export default function Forgot() {
  return (
    <>
      <AuthTitle title="Reset your password" body="Enter the email you joined with. If it matches an account, we'll send a link to choose a new password." />
      <ActionForm action={forgotAction} className="space-y-5">
        <FInput name="email" label="Email" type="email" autoComplete="email" required autoFocus />
        <Submit size="lg" className="w-full" pendingText="Sending…">
          Send reset link
        </Submit>
      </ActionForm>
      <AuthSwitch prompt="Remembered it?" href="/login" label="Back to log in" />
    </>
  );
}
