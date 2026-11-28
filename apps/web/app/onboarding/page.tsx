import { redirect } from "next/navigation";
/** After registration: send members to their profile to finish onboarding. */
export default async function Onboarding({ searchParams }: { searchParams: Promise<{ email?: string; minor?: string }> }) {
  const sp = await searchParams;
  redirect(`/dashboard/profile?welcome=1${sp.email === "pending" ? "&email=pending" : ""}`);
}
