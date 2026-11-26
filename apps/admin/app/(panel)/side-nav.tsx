"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@ysb/ui";
type G = { title?: string; items: { href: string; label: string; count: number }[] };
export function AdminSideNav({ groups }: { groups: G[] }) {
  const p = usePathname();
  return (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-2 py-3">
      {groups.map((g, i) => (
        <div key={i} className={i ? "mt-4" : ""}>
          {g.title && <p className="mb-1 px-2 text-[10px] font-semibold tracking-wider text-ink-400 uppercase">{g.title}</p>}
          {g.items.map((it) => {
            const active = it.href === "/" ? p === "/" : p === it.href || (p.startsWith(it.href + "/") && !(it.href === "/content" && /^\/content\/(navigation|stories|team|policies|announcements)/.test(p)));
            return (
              <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined} className={cn("flex items-center rounded-md px-2 py-1.5 text-[13px]", active ? "bg-white/10 font-medium text-white" : "hover:bg-white/5 hover:text-white")}>
                <span className="flex-1">{it.label}</span>
                {it.count > 0 && <span className="rounded bg-signal px-1.5 text-[10px] font-semibold text-white tabular-nums">{it.count}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
