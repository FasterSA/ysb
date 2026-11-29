import Link from "next/link";
import { prisma } from "@ysb/db";
import { env, settings, themes } from "@ysb/core";
import { Avatar, Logo } from "@ysb/ui";
import { activeRole, NAV, ROLE_TITLES } from "@/lib/dash";
import { requireActor } from "@/lib/session";
import { logoutAction } from "@/app/actions/auth";
import { switchRole } from "@/app/actions/dash";
import { SideNav } from "./side-nav";

export const metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/dashboard");
  const [{ role, roles }, org, unread, incoming, requests, me, dashTheme] = await Promise.all([
    activeRole(actor),
    settings.getSetting("organisation"),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
    prisma.connection.count({ where: { addresseeId: actor.id, status: "PENDING" } }),
    prisma.mentorshipRequest.count({ where: { status: "PENDING", mentor: { userId: actor.id } } }),
    prisma.profile.findUnique({ where: { userId: actor.id }, select: { photoKey: true, slug: true } }),
    themes.getActiveTheme("dashboard"),
  ]);
  const dashCss = dashTheme ? themes.themeToCss(dashTheme) : "";
  const badges = { notif: unread, incoming, requests };
  const groups = NAV[role].map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, count: i.badge ? badges[i.badge] : 0 })) }));
  return (
    <div className="flex min-h-screen">
      {dashCss && <style dangerouslySetInnerHTML={{ __html: dashCss }} />}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-ink-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-ink-100 px-4">
          <Link href="/">
            <Logo name={org.shortName || "YSB"} />
          </Link>
        </div>
        <SideNav groups={groups} />
        {actor.isStaff && (
          <a href={env.adminUrl} className="mx-3 mb-2 rounded-lg border border-ink-200 px-3 py-2 text-sm text-ink-700 hover:bg-ink-50">
            Open Admin Panel ↗
          </a>
        )}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200 bg-white px-4 lg:px-8">
          <details className="relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-lg border border-ink-200 px-3 py-1.5 text-sm [&::-webkit-details-marker]:hidden">Menu</summary>
            <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-ink-200 bg-white shadow-lg">
              <SideNav groups={groups} />
            </div>
          </details>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{ROLE_TITLES[role]} workspace</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {roles.length > 1 && (
              <form action={switchRole} className="flex items-center gap-2">
                <label htmlFor="role-switch" className="sr-only">
                  Switch workspace
                </label>
                <select id="role-switch" name="role" defaultValue={role} className="h-9 rounded-lg border border-ink-300 bg-white px-2 text-sm">
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_TITLES[r]}
                    </option>
                  ))}
                </select>
                <button className="h-9 rounded-lg border border-ink-300 px-3 text-sm hover:bg-ink-50">Switch</button>
              </form>
            )}
            <Link href="/" className="hidden rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-100 sm:block">
              Website
            </Link>
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-0.5 hover:bg-ink-100 [&::-webkit-details-marker]:hidden" aria-label="Account menu">
                <Avatar name={actor.name} size={32} />
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-ink-200 bg-white p-1 shadow-lg">
                <p className="truncate px-3 py-2 text-sm font-medium">{actor.name}</p>
                <p className="truncate px-3 pb-2 text-xs text-ink-500">{actor.email}</p>
                {me && (
                  <Link href={`/founders/${me.slug}`} className="block rounded-lg px-3 py-2 text-sm hover:bg-ink-50">
                    View public profile
                  </Link>
                )}
                <Link href="/dashboard/settings" className="block rounded-lg px-3 py-2 text-sm hover:bg-ink-50">
                  Settings
                </Link>
                <form action={logoutAction}>
                  <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Log out</button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-8 lg:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
