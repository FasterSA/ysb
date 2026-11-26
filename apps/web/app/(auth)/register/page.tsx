import { redirect } from "next/navigation";
import { settings } from "@ysb/core";
import { Alert } from "@ysb/ui";
import { AuthSwitch, AuthTitle } from "@/components/auth";
import { getActor } from "@/lib/session";
import { getGeo } from "@/lib/geo";
import { RegisterForm } from "./form";

export const metadata = { title: "Join YSB" };

const ROLES = ["founder", "student", "mentor", "investor"];

export default async function Register({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  if (await getActor()) redirect("/dashboard");
  const sp = await searchParams;
  const [reg, geo] = await Promise.all([settings.getSetting("registration"), getGeo()]);
  return (
    <>
      <AuthTitle kicker="Join YSB" title="Create your free account" body="Membership is free and open to young people across Bangladesh. It takes about two minutes." />
      {reg.open ? (
        <RegisterForm districts={geo.districts.map((d) => ({ value: d.id, label: d.name }))} allowMinors={reg.allowMinors} defaultRole={ROLES.includes(sp.as ?? "") ? sp.as : "founder"} />
      ) : (
        <Alert tone="info">Public registration is currently closed. Please check back later.</Alert>
      )}
      <AuthSwitch prompt="Already a member?" href="/login" label="Log in" />
    </>
  );
}
