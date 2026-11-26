"use client";
import { Fragment, createContext, useActionState, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Alert, Button, Checkbox, Field, Input, Select, Textarea, cn } from "@ysb/ui";
import type { ActionState } from "@/lib/action";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;
const Ctx = createContext<{ state: ActionState; n: number }>({ state: null, n: 0 });

export function ActionForm({ action, children, className, hideSuccess, onSuccessReset, encType, id }: { action: Action; children: ReactNode; className?: string; hideSuccess?: boolean; onSuccessReset?: boolean; encType?: string; id?: string }) {
  const [state, formAction] = useActionState(action, null);
  const count = useRef(0);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state) count.current++;
    if (state && !state.ok) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  return (
    <form ref={ref} id={id} action={formAction} className={className} encType={encType} noValidate>
      {state?.message && !(state.ok && hideSuccess) && (
        <Alert tone={state.ok ? "success" : "error"} className="mb-4">
          {state.message}
        </Alert>
      )}
      <Ctx.Provider value={{ state, n: count.current }}>
        {/* Keyed fragment (not a wrapper element) so a parent's space-y-* reaches the fields, while the
            key still remounts them after a failed submit or a successful reset. */}
        <Fragment key={state && (!state.ok || onSuccessReset) ? `s${count.current}-${state.ok}` : "init"}>{children}</Fragment>
      </Ctx.Provider>
    </form>
  );
}

function useField(name: string, def?: unknown) {
  const { state } = useContext(Ctx);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const v = state?.ok === false && state.values && name in state.values ? state.values[name] : def;
  return { error: state?.fields?.[name], value: v, id: `${name}-${uid}` };
}

type Base = { name: string; label: ReactNode; hint?: ReactNode; required?: boolean; className?: string };

export function FInput({ name, label, hint, required, className, defaultValue, ...p }: Base & Omit<ComponentProps<"input">, "name">) {
  const f = useField(name, defaultValue);
  return (
    <Field label={label} name={name} id={f.id} error={f.error} hint={hint} required={required} className={className}>
      <Input id={f.id} name={name} defaultValue={f.value as string} invalid={!!f.error} required={required} {...p} />
    </Field>
  );
}
export function FTextarea({ name, label, hint, required, className, defaultValue, ...p }: Base & Omit<ComponentProps<"textarea">, "name">) {
  const f = useField(name, defaultValue);
  return (
    <Field label={label} name={name} id={f.id} error={f.error} hint={hint} required={required} className={className}>
      <Textarea id={f.id} name={name} defaultValue={f.value as string} invalid={!!f.error} required={required} {...p} />
    </Field>
  );
}
export function FSelect({ name, label, hint, required, className, defaultValue, options, placeholder, ...p }: Base & Omit<ComponentProps<"select">, "name"> & { options: { value: string; label: string }[]; placeholder?: string }) {
  const f = useField(name, defaultValue);
  return (
    <Field label={label} name={name} id={f.id} error={f.error} hint={hint} required={required} className={className}>
      <Select id={f.id} name={name} defaultValue={(f.value as string) ?? ""} invalid={!!f.error} required={required} {...p}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}
/** Password input with a show/hide toggle. */
export function FPassword({ name, label, hint, required, className, ...p }: Base & Omit<ComponentProps<"input">, "name" | "type" | "defaultValue">) {
  const f = useField(name);
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} name={name} id={f.id} error={f.error} hint={hint} required={required} className={className}>
      <div className="relative">
        <Input id={f.id} name={name} type={shown ? "text" : "password"} invalid={!!f.error} required={required} className="pr-12" {...p} />
        <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide" : "Show"} title={shown ? "Hide password" : "Show password"} aria-pressed={shown} aria-controls={f.id} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-ink-500 transition-colors hover:text-ink-900">
          {shown ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
        </button>
      </div>
    </Field>
  );
}

/** Radio choice rendered as selectable cards (e.g. "I am joining as…"). */
export function FChoiceCards({ name, label, options, defaultValue, columns = 2, className }: { name: string; label: ReactNode; options: { value: string; label: string; description?: string }[]; defaultValue?: string; columns?: 1 | 2; className?: string }) {
  const f = useField(name, defaultValue);
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 block text-[length:var(--label-fs,0.875rem)] font-medium text-ink-900">{label}</legend>
      <div className={cn("grid gap-2.5", columns === 2 && "sm:grid-cols-2")}>
        {options.map((o) => (
          <label key={o.value} className="group relative flex cursor-pointer flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white px-4 py-3 transition-[border-color,background-color,box-shadow] duration-150 hover:border-ink-300 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50/60 has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-brand-600)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600">
            <input type="radio" name={name} value={o.value} defaultChecked={f.value === o.value} className="sr-only" />
            <span className="flex items-center justify-between gap-3">
              <span className="text-[length:var(--label-fs,0.875rem)] font-semibold text-ink-900">{o.label}</span>
              <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full border border-ink-300 bg-white group-has-[:checked]:border-brand-600 group-has-[:checked]:bg-brand-600">
                <span className="size-1.5 rounded-full bg-white" />
              </span>
            </span>
            {o.description && <span className="mt-0.5 text-meta text-ink-600">{o.description}</span>}
          </label>
        ))}
      </div>
      {f.error && <p className="mt-1 text-[13px] text-red-600">{f.error}</p>}
    </fieldset>
  );
}

export function FCheckbox({ name, label, description, defaultChecked, value = "on", className }: { name: string; label: ReactNode; description?: ReactNode; defaultChecked?: boolean; value?: string; className?: string }) {
  const f = useField(name, defaultChecked ? value : undefined);
  const checked = Array.isArray(f.value) ? f.value.includes(value) : f.value === value || f.value === true;
  return (
    <div className={className}>
      <Checkbox name={name} value={value} label={label} description={description} defaultChecked={checked} aria-invalid={!!f.error || undefined} />
      {f.error && <p className="mt-1 text-[13px] text-red-600">{f.error}</p>}
    </div>
  );
}

export function Submit({ children, variant, size, className, pendingText }: { children: ReactNode; variant?: "primary" | "outline" | "danger" | "secondary" | "ghost" | "navy"; size?: "sm" | "md" | "lg"; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} aria-busy={pending} className={className}>
      {pending ? (pendingText ?? "Working…") : children}
    </Button>
  );
}

/** One-click action button (e.g. Follow, Approve) with an optional confirmation dialog and inline result. */
export function ActionButton({ action, children, confirm, confirmLabel = "Confirm", variant = "outline", size = "sm", fields, className, pendingText }: { action: Action; children: ReactNode; confirm?: string; confirmLabel?: string; variant?: "primary" | "outline" | "danger" | "secondary" | "ghost" | "navy"; size?: "sm" | "md"; fields?: Record<string, string>; className?: string; pendingText?: string }) {
  const [state, formAction] = useActionState(action, null);
  const dlg = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={formAction} className={cn("inline-flex flex-col items-start gap-1", className)}>
      {Object.entries(fields ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {confirm ? (
        <>
          <Button variant={variant} size={size} onClick={() => dlg.current?.showModal()}>
            {children}
          </Button>
          <dialog ref={dlg} className="m-auto w-[min(92vw,420px)] rounded-xl border border-ink-200 p-0 shadow-xl backdrop:bg-navy/40">
            <div className="p-5">
              <p className="font-semibold">{confirm}</p>
              <p className="mt-1 text-sm text-ink-500">This action is recorded in the audit log.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-ink-100 bg-ink-50 px-5 py-3">
              <Button variant="outline" size="sm" onClick={() => dlg.current?.close()}>
                Cancel
              </Button>
              <Button
                variant={variant === "danger" ? "danger" : "primary"}
                size="sm"
                onClick={() => {
                  dlg.current?.close();
                  form.current?.requestSubmit();
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </dialog>
        </>
      ) : (
        <Submit variant={variant} size={size} pendingText={pendingText}>
          {children}
        </Submit>
      )}
      {state?.message && <span role="status" className={cn("text-xs", state.ok ? "text-brand-700" : "text-red-600")}>{state.message}</span>}
    </form>
  );
}
