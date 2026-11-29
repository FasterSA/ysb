"use client";
import { useActionState } from "react";
import { subscribeNewsletter } from "@/app/actions/site";

export function NewsletterForm({ source = "footer", dark = false, buttonLabel = "Subscribe", placeholder = "Enter your email" }: { source?: string; dark?: boolean; buttonLabel?: string; placeholder?: string }) {
  const [state, formAction, pending] = useActionState(subscribeNewsletter, null);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="source" value={source} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          name="email"
          required
          placeholder={placeholder}
          aria-label="Email address"
          className={
            dark
              ? "h-10 flex-1 rounded-lg border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 focus:border-white focus:outline-none"
              : "h-10 flex-1 rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none"
          }
        />
        <button
          type="submit"
          disabled={pending}
          className={
            dark
              ? "h-10 shrink-0 rounded-lg bg-white px-4 text-sm font-semibold text-forest transition-colors hover:bg-brand-50 disabled:opacity-60"
              : "h-10 shrink-0 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
          }
        >
          {pending ? "Subscribing…" : buttonLabel}
        </button>
      </div>
      {state?.message && (
        <p role="status" className={`text-xs ${state.ok ? (dark ? "text-brand-200" : "text-brand-700") : dark ? "text-red-300" : "text-red-600"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
