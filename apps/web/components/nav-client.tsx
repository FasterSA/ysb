"use client";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { buttonClass, cn } from "@ysb/ui";

export type NavChild = { href: string; label: string; description?: string | null };
export type NavEntry = NavChild & { children: NavChild[] };

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
const entryActive = (path: string, e: NavEntry) => (e.children.length ? e.children.some((c) => isActive(path, c.href)) : isActive(path, e.href));

/** Desktop navigation: top-level links and dropdown menus (click, hover, keyboard). */
export function DesktopNav({ entries }: { entries: NavEntry[] }) {
  const path = usePathname();
  const [open, setOpen] = useState<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const close = useCallback(() => setOpen(null), []);
  useEffect(() => close(), [path, close]);
  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => !navRef.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        navRef.current?.querySelector<HTMLButtonElement>(`[data-trigger="${open}"]`)?.focus();
        close();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const hoverOpen = (i: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(i), open === null ? 90 : 0);
  };
  const hoverClose = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(close, 160);
  };

  return (
    <nav ref={navRef} aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
      {entries.map((e, i) => {
        const active = entryActive(path, e);
        if (!e.children.length)
          return (
            <Link key={e.href + i} href={e.href} aria-current={active ? "page" : undefined} className={cn("relative rounded-lg px-3 py-2 text-[15px] font-medium transition-colors", active ? "text-brand-800" : "text-ink-700 hover:bg-mist hover:text-ink-900")}>
              {e.label}
              {active && <span aria-hidden className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-brand-600" />}
            </Link>
          );
        const panelId = `nav-panel-${i}`;
        const wide = e.children.length > 4;
        return (
          <div key={e.href + i} className="relative" onPointerEnter={(ev) => ev.pointerType === "mouse" && hoverOpen(i)} onPointerLeave={(ev) => ev.pointerType === "mouse" && hoverClose()}>
            <button
              type="button"
              data-trigger={i}
              aria-expanded={open === i}
              aria-controls={panelId}
              onClick={() => setOpen(open === i ? null : i)}
              onKeyDown={(ev) => {
                if (ev.key === "ArrowDown") {
                  ev.preventDefault();
                  setOpen(i);
                  requestAnimationFrame(() => document.getElementById(panelId)?.querySelector<HTMLAnchorElement>("a")?.focus());
                }
              }}
              className={cn("relative flex items-center gap-1 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors", active || open === i ? "text-brand-800" : "text-ink-700 hover:bg-mist hover:text-ink-900", open === i && "bg-mist")}
            >
              {e.label}
              <ChevronDown className={cn("size-4 transition-transform duration-200", open === i && "rotate-180")} aria-hidden />
              {active && <span aria-hidden className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-brand-600" />}
            </button>
            {open === i && (
              <div id={panelId} className={cn("drop-in absolute top-full left-0 z-50 pt-3", wide ? "w-[600px]" : "w-[340px]")}>
                <div
                  className="rounded-[var(--radius-panel)] border border-ink-200 bg-white p-2 shadow-[var(--shadow-pop)]"
                  onKeyDown={(ev) => {
                    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
                    ev.preventDefault();
                    const links = [...(ev.currentTarget.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
                    const idx = links.indexOf(document.activeElement as HTMLAnchorElement);
                    links[(idx + (ev.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
                  }}
                >
                  <ul className={cn("grid gap-0.5", wide && "grid-cols-2")}>
                    {e.children.map((c) => {
                      const on = isActive(path, c.href);
                      return (
                        <li key={c.href + c.label}>
                          <Link href={c.href} aria-current={on ? "page" : undefined} onClick={close} className={cn("block rounded-xl px-4 py-3 transition-colors hover:bg-mist focus-visible:bg-mist", on && "bg-brand-50")}>
                            <span className={cn("block text-[15px] font-semibold", on ? "text-brand-800" : "text-ink-900")}>{c.label}</span>
                            {c.description && <span className="mt-0.5 block text-meta text-ink-500">{c.description}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/** Mobile drawer: grouped links, account actions and language switch. */
export function MobileNav({ entries, signedIn, labels, langSwitch, joinHref = "/register", showLogin = true, showSearch = true }: { entries: NavEntry[]; signedIn: boolean; labels: { login: string; join: string; dashboard: string; search: string; menu: string; close: string }; langSwitch: React.ReactNode; joinHref?: string; showLogin?: boolean; showSearch?: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const id = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="rounded-lg p-2.5 text-ink-800 hover:bg-mist lg:hidden" aria-label={labels.menu} aria-expanded={open} aria-controls={id}>
        <Menu className="size-6" />
      </button>
      {/* Portalled to <body>: the sticky header uses backdrop-filter, which would otherwise become the
          containing block for this fixed overlay and clip it to the header's height. */}
      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[60] font-text text-ink-900 lg:hidden" role="dialog" aria-modal="true" aria-label={labels.menu} id={id}>
          <button type="button" aria-label={labels.close} tabIndex={-1} className="fade-in absolute inset-0 bg-ink-950/40" onClick={() => setOpen(false)} />
          <div className="slide-in absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white shadow-[var(--shadow-pop)]">
            <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-ink-200 px-5">
              {showSearch ? (
                <Link href="/search" className="flex items-center gap-2 rounded-lg px-2 py-2 text-small font-medium text-ink-700 hover:bg-mist">
                  <Search className="size-5" aria-hidden />
                  {labels.search}
                </Link>
              ) : (
                <span />
              )}
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="rounded-lg p-2.5 text-ink-800 hover:bg-mist" aria-label={labels.close}>
                <X className="size-6" />
              </button>
            </div>
            <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 py-4">
              {entries.map((e, i) =>
                e.children.length ? (
                  <div key={e.href + i} className="border-b border-ink-100 py-3 last:border-0">
                    <p className="px-2 pb-1 text-meta font-semibold text-ink-500">{e.label}</p>
                    <ul>
                      {e.children.map((c) => (
                        <li key={c.href + c.label}>
                          <Link href={c.href} aria-current={isActive(path, c.href) ? "page" : undefined} className={cn("block rounded-lg px-2 py-2.5 text-[17px] font-medium", isActive(path, c.href) ? "bg-brand-50 text-brand-800" : "text-ink-900 hover:bg-mist")}>
                            {c.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div key={e.href + i} className="border-b border-ink-100 py-3 last:border-0">
                    <Link href={e.href} aria-current={isActive(path, e.href) ? "page" : undefined} className={cn("block rounded-lg px-2 py-2.5 text-[17px] font-medium", isActive(path, e.href) ? "bg-brand-50 text-brand-800" : "text-ink-900 hover:bg-mist")}>
                      {e.label}
                    </Link>
                  </div>
                ),
              )}
            </nav>
            <div className="shrink-0 space-y-3 border-t border-ink-200 p-5">
              {signedIn ? (
                <Link href="/dashboard" className={buttonClass("primary", "lg", "w-full")}>
                  {labels.dashboard}
                </Link>
              ) : (
                <div className={cn("grid gap-2", showLogin && labels.join ? "grid-cols-2" : "grid-cols-1")}>
                  {showLogin && (
                    <Link href="/login" className={buttonClass("outline", "lg")}>
                      {labels.login}
                    </Link>
                  )}
                  {labels.join && (
                    <Link href={joinHref} className={buttonClass("primary", "lg")}>
                      {labels.join}
                    </Link>
                  )}
                </div>
              )}
              {langSwitch && <div className="flex justify-center">{langSwitch}</div>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
