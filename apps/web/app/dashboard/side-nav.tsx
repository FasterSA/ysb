"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@ysb/ui";

type G = { title?: string; items: { href: string; label: string; count: number }[] };
export function SideNav({ groups }: { groups: G[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-4">
      {groups.map((g, i) => (
        <div key={i} className={i ? "mt-5" : ""}>
          {g.title && <p className="mb-1 px-2.5 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">{g.title}</p>}
          {g.items.map((it) => {
            const active = it.href === "/dashboard" ? path === "/dashboard" : path === it.href || path.startsWith(it.href + "/");
            return (
              <Link key={it.href + it.label} href={it.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition", active ? "bg-brand-50 font-medium text-brand-800" : "text-ink-700 hover:bg-ink-50")}>
                <span className="flex-1">{it.label}</span>
                {it.count > 0 && <span className="rounded-full bg-signal px-1.5 text-[11px] font-medium text-white tabular-nums">{it.count}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
