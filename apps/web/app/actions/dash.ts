"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/session";
import { availableRoles } from "@/lib/dash";
import type { DashboardRole } from "@ysb/core";

export async function switchRole(fd: FormData) {
  const a = await getActor();
  if (!a) redirect("/login");
  const r = String(fd.get("role")) as DashboardRole;
  if ((await availableRoles(a)).includes(r)) (await cookies()).set("ysb_role", r, { path: "/", httpOnly: true, sameSite: "lax" });
  redirect("/dashboard");
}
