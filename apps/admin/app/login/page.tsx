import { redirect } from "next/navigation";
import { Card, LogoMark } from "@ysb/ui";
import { ActionForm, FInput, Submit } from "@/components/form";
import { adminLogin } from "@/app/actions/auth";
import { getAdminSession } from "@/lib/session";

export const metadata = { title: "Sign in" };
export default async function Login() {
  const s = await getAdminSession();
  if (s?.mfaVerified) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center bg-navy px-4">
      <Card className="w-full max-w-sm p-7">
        <div className="mb-6 flex items-center gap-2">
          <LogoMark size={32} />
          <div>
            <p className="font-semibold">YSB Admin Panel</p>
            <p className="text-xs text-ink-500">Authorised staff only. Activity is audit-logged.</p>
          </div>
        </div>
        <ActionForm action={adminLogin} className="space-y-4">
          <FInput name="email" label="Email" type="email" autoComplete="username" required />
          <FInput name="password" label="Password" type="password" autoComplete="current-password" required />
          <Submit className="w-full">Sign in</Submit>
        </ActionForm>
      </Card>
    </main>
  );
}
