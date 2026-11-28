import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@ysb/db";
import { auth } from "@ysb/core";
import { Alert, Card } from "@ysb/ui";
import { ActionForm, FInput, Submit } from "@/components/form";
import { verify2fa } from "@/app/actions/auth";
import { getAdminSession } from "@/lib/session";

export const metadata = { title: "Two-factor authentication" };

export default async function TwoFactor() {
  const s = await getAdminSession();
  if (!s) redirect("/login");
  if (s.mfaVerified) redirect("/");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: s.actor.id }, select: { totpEnabledAt: true } });
  const setup = !u.totpEnabledAt ? await auth.beginTotpSetup(s.actor.id) : null;
  const qr = setup ? await QRCode.toString(setup.uri, { type: "svg", margin: 1, width: 180 }) : null;
  return (
    <main className="grid min-h-screen place-items-center bg-navy px-4">
      <Card className="w-full max-w-sm p-7">
        <h1 className="text-lg font-semibold">{setup ? "Set up two-factor authentication" : "Two-factor authentication"}</h1>
        {setup ? (
          <>
            <Alert className="mt-3">Two-factor authentication is required for administrators. Scan this code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…), then enter the 6-digit code.</Alert>
            <div className="mt-4 flex justify-center" dangerouslySetInnerHTML={{ __html: qr! }} />
            <p className="mt-2 text-center font-mono text-xs break-all text-ink-500">{setup.secret}</p>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-500">Enter the 6-digit code from your authenticator app.</p>
        )}
        <ActionForm action={verify2fa} className="mt-5 space-y-4">
          <input type="hidden" name="mode" value={setup ? "setup" : "verify"} />
          <FInput name="code" label="Code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required />
          <Submit className="w-full">Verify</Submit>
        </ActionForm>
      </Card>
    </main>
  );
}
