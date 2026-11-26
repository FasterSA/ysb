import { cn } from "@ysb/ui";

/** Numbered group of fields in a long public form. Keeps forms short-looking and scannable. */
export function FormSection({ n, title, description, children, className }: { n?: number; title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={cn("grid gap-5 border-t border-ink-200 pt-8 first-of-type:border-0 first-of-type:pt-0 md:grid-cols-[11rem_1fr] md:gap-8", className)}>
      <legend className="contents">
        <span className="block">
          {n !== undefined && <span className="numeral block text-[1.375rem] leading-none text-brand-700">{String(n).padStart(2, "0")}</span>}
          <span className="title-sm mt-2 block">{title}</span>
          {description && <span className="mt-1 block text-small text-ink-600">{description}</span>}
        </span>
      </legend>
      <div className="min-w-0 space-y-5">{children}</div>
    </fieldset>
  );
}

/** "What happens next" list for form asides. */
export function NextSteps({ title, steps, className }: { title: string; steps: string[]; className?: string }) {
  return (
    <div className={cn("rounded-[var(--radius-panel)] bg-mist p-6", className)}>
      <h2 className="title-sm">{title}</h2>
      <ol className="mt-4 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-small text-ink-700">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white font-semibold text-meta text-brand-800 ring-1 ring-brand-200">{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
