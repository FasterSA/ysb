"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition } from "react";
import { ChevronDown, Loader2, SlidersHorizontal } from "lucide-react";
import { cn } from "@ysb/ui";

const Ctx = createContext<{ pending: boolean; go: (url: string) => void }>({ pending: false, go: () => {} });

/**
 * Wraps a directory page. Filter changes navigate inside a transition, so the current results stay
 * on screen (dimmed) until the new ones arrive instead of flashing a blank page.
 */
export function DirectoryRoot({ children, className }: { children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Ctx.Provider value={{ pending, go: (url) => start(() => router.push(url, { scroll: false })) }}>
      <div data-pending={pending || undefined} aria-busy={pending || undefined} className={cn("group/dir", className)}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

/** GET form that works without JavaScript; with it, selects apply immediately. */
export function DirectoryForm({ action, children, className }: { action: string; children: React.ReactNode; className?: string }) {
  const { go } = useContext(Ctx);
  const ref = useRef<HTMLFormElement>(null);
  const submit = () => {
    const fd = new FormData(ref.current!);
    const u = new URLSearchParams();
    for (const [k, v] of fd) if (typeof v === "string" && v.trim()) u.set(k, v.trim());
    const q = u.toString();
    go(q ? `${action}?${q}` : action);
  };
  return (
    <form
      ref={ref}
      action={action}
      method="get"
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onChange={(e) => {
        if ((e.target as HTMLElement).tagName === "SELECT") submit();
      }}
    >
      {children}
    </form>
  );
}

export function PendingSpinner({ className }: { className?: string }) {
  const { pending } = useContext(Ctx);
  if (!pending) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-meta text-ink-500", className)} role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      Updating results
    </span>
  );
}

/** On small screens the filters fold behind a toggle; from `sm` up they are always shown. */
export function FiltersPanel({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(activeCount > 0);
  return (
    <div className="mt-4">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between rounded-lg border border-ink-200 px-3 py-2.5 text-small font-medium sm:hidden">
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="size-4" aria-hidden />
          Filters{activeCount ? ` (${activeCount})` : ""}
        </span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div className={cn("mt-3 sm:mt-0 sm:block", open ? "block" : "hidden")}>{children}</div>
    </div>
  );
}
