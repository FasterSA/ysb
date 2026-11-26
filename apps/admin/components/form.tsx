"use client";
import { Fragment, createContext, useActionState, useContext, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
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
        <Fragment key={state && (!state.ok || onSuccessReset) ? `s${count.current}-${state.ok}` : "init"}>
          {children}
        </Fragment>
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
