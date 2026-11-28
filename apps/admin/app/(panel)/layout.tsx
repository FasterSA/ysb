import { prisma } from "@ysb/db";
import { env } from "@ysb/core";
import { Avatar, LogoMark } from "@ysb/ui";
import { requireAdmin } from "@/lib/session";
import { ADMIN_NAV } from "@/lib/nav";
import { adminLogout } from "@/app/actions/auth";
import { AdminSideNav } from "./side-nav";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireAdmin();
  const inReview = { status: "REVIEW" as const, deletedAt: null };
  const [verification, reports, inquiries, campus, rp, rn, rs] = await Promise.all([
    prisma.verificationApplication.count({ where: { status: "PENDING" } }),
    prisma.moderationReport.count({ where: { status: { in: ["OPEN", "ESCALATED"] } } }),
    prisma.contactInquiry.count({ where: { status: "NEW" } }),
    prisma.campusApplication.count({ where: { status: "PENDING" } }),
    prisma.page.count({ where: inReview }),
    prisma.newsArticle.count({ where: inReview }),
    prisma.story.count({ where: inReview }),
  ]);
  const counts: Record<string, number> = { verification, reports, inquiries, campus, review: rp + rn + rs };
  const groups = ADMIN_NAV.map((g) => ({ title: g.title, items: g.items.filter((i) => actor.permissions.has(i.perm)).map((i) => ({ href: i.href, label: i.label, count: i.badge ? counts[i.badge] : 0 })) })).filter((g) => g.items.length);
  const role = actor.roles.find((r) => r.staff)?.name ?? "Staff";
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-navy text-ink-300 lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
          <LogoMark size={28} />
          <span className="text-sm font-semibold text-white">YSB Admin</span>
        </div>
        <AdminSideNav groups={groups} />
        <a href={env.appUrl} className="m-3 rounded-md border border-white/10 px-3 py-2 text-xs hover:bg-white/5">
          View public website ↗
        </a>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-200 bg-white px-4 lg:px-6">
          <details className="relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-md border border-ink-200 px-2.5 py-1 text-sm [&::-webkit-details-marker]:hidden">Menu</summary>
            <div className="absolute left-0 top-full z-50 mt-2 w-64 rounded-lg bg-navy text-ink-300 shadow-xl">
              <AdminSideNav groups={groups} />
            </div>
          </details>
          <form action="/members" className="hidden md:block">
            <label htmlFor="gsearch" className="sr-only">Search members</label>
            <input id="gsearch" name="q" placeholder="Search members by name or email…" className="h-9 w-80 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm focus:border-brand-600 focus:bg-white focus:outline-none" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-ink-500 sm:inline">{role}</span>
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden" aria-label="Account menu">
                <Avatar name={actor.name} size={30} />
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-ink-200 bg-white p-1 shadow-lg">
                <p className="truncate px-3 py-2 text-sm font-medium">{actor.name}</p>
                <p className="truncate px-3 pb-2 text-xs text-ink-500">{actor.email}</p>
                <form action={adminLogout}>
                  <button className="w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Sign out</button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
