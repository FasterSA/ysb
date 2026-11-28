import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@ysb/db";
import type { Actor, DashboardRole } from "@ysb/core";

export const ROLE_TITLES: Record<DashboardRole, string> = {
  founder: "Founder",
  student: "Student",
  mentor: "Mentor",
  investor: "Investor",
  campus_ambassador: "Campus Ambassador",
  club_executive: "Club Executive",
  faculty_advisor: "Faculty Advisor",
  district_coordinator: "District Coordinator",
  divisional_coordinator: "Divisional Coordinator",
  jury_member: "Jury Member",
};

/** Dashboard roles available to this member (derived from server-side role grants and records). */
export async function availableRoles(actor: Actor): Promise<DashboardRole[]> {
  const keys = new Set(actor.roles.map((r) => r.key));
  const [profile, mentor, investor] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: actor.id }, select: { primaryRole: true } }),
    prisma.mentor.findUnique({ where: { userId: actor.id }, select: { id: true } }),
    prisma.investor.findUnique({ where: { userId: actor.id }, select: { id: true } }),
  ]);
  const out: DashboardRole[] = [];
  const add = (r: DashboardRole) => !out.includes(r) && out.push(r);
  if (keys.has("founder") || profile?.primaryRole === "founder") add("founder");
  if (keys.has("student") || profile?.primaryRole === "student") add("student");
  if (keys.has("mentor") || mentor) add("mentor");
  if (keys.has("investor") || investor) add("investor");
  for (const k of ["campus_ambassador", "club_executive", "faculty_advisor", "district_coordinator", "divisional_coordinator", "jury_member"] as const) if (keys.has(k)) add(k);
  if (!out.length) add("founder");
  return out;
}

export async function activeRole(actor: Actor): Promise<{ role: DashboardRole; roles: DashboardRole[] }> {
  const roles = await availableRoles(actor);
  const c = (await cookies()).get("ysb_role")?.value as DashboardRole | undefined;
  return { role: c && roles.includes(c) ? c : roles[0], roles };
}

type Item = { href: string; label: string; badge?: "notif" | "requests" | "incoming" };
type Group = { title?: string; items: Item[] };
const common: Group = { items: [{ href: "/dashboard/notifications", label: "Notifications", badge: "notif" }, { href: "/dashboard/settings", label: "Settings" }] };

export const NAV: Record<DashboardRole, Group[]> = {
  founder: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/profile", label: "My Profile" }] },
    { title: "Ventures", items: [{ href: "/dashboard/businesses", label: "My Businesses" }, { href: "/dashboard/team", label: "Team Members" }] },
    { title: "Ecosystem", items: [{ href: "/dashboard/network", label: "My Network", badge: "incoming" }, { href: "/dashboard/mentorship", label: "Mentorship" }, { href: "/dashboard/events", label: "Events" }, { href: "/dashboard/awards", label: "Awards" }, { href: "/dashboard/opportunities", label: "Opportunities" }, { href: "/dashboard/saved", label: "Saved Items" }] },
    common,
  ],
  student: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/profile", label: "Profile" }] },
    { title: "Campus", items: [{ href: "/dashboard/club", label: "Campus Club" }, { href: "/dashboard/ideas", label: "Startup Ideas" }, { href: "/dashboard/competitions", label: "Competitions" }] },
    { title: "Grow", items: [{ href: "/dashboard/events", label: "Events" }, { href: "/dashboard/learning", label: "Learning" }, { href: "/dashboard/certificates", label: "Certificates" }, { href: "/dashboard/opportunities", label: "Opportunities" }, { href: "/dashboard/network", label: "Network", badge: "incoming" }] },
    common,
  ],
  mentor: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/expertise", label: "Public Profile & Expertise" }] },
    { title: "Mentoring", items: [{ href: "/dashboard/requests", label: "Requests", badge: "requests" }, { href: "/dashboard/sessions", label: "Sessions" }, { href: "/dashboard/events", label: "Events" }] },
    common,
  ],
  investor: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/discover", label: "Discover Startups" }, { href: "/dashboard/network", label: "Network", badge: "incoming" }, { href: "/dashboard/events", label: "Events" }, { href: "/dashboard/opportunities", label: "Opportunities" }] },
    common,
  ],
  campus_ambassador: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/club", label: "Assigned Campus" }, { href: "/dashboard/club/members", label: "Student Registrations" }, { href: "/dashboard/events", label: "Campus Events" }, { href: "/dashboard/club/reports", label: "Campus Reports" }] },
    common,
  ],
  club_executive: [
    { items: [{ href: "/dashboard", label: "Club Overview" }, { href: "/dashboard/club", label: "Institution Profile" }] },
    { title: "Club", items: [{ href: "/dashboard/club/members", label: "Members" }, { href: "/dashboard/club/committee", label: "Executive Committee" }, { href: "/dashboard/club/market", label: "Startup Market" }, { href: "/dashboard/competitions", label: "Competitions" }, { href: "/dashboard/events", label: "Events" }, { href: "/dashboard/club/reports", label: "Activity Reports" }] },
    common,
  ],
  faculty_advisor: [
    { items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/club", label: "Assigned Club" }, { href: "/dashboard/club/members", label: "Members" }, { href: "/dashboard/club/committee", label: "Committee approvals" }, { href: "/dashboard/club/market", label: "Approvals · Market" }, { href: "/dashboard/club/reports", label: "Activity Reports" }] },
    common,
  ],
  district_coordinator: [
    { items: [{ href: "/dashboard", label: "District Overview" }, { href: "/dashboard/region/campuses", label: "Assigned Campuses" }, { href: "/dashboard/region/reports", label: "Reports" }, { href: "/dashboard/events", label: "Events" }] },
    common,
  ],
  divisional_coordinator: [
    { items: [{ href: "/dashboard", label: "Division Overview" }, { href: "/dashboard/region/campuses", label: "Districts & Campuses" }, { href: "/dashboard/region/reports", label: "Report Review" }, { href: "/dashboard/events", label: "Events" }] },
    common,
  ],
  jury_member: [{ items: [{ href: "/dashboard", label: "Overview" }, { href: "/dashboard/jury", label: "Assigned nominations" }] }, common],
};
