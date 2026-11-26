import "server-only";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AppError } from "@ysb/core";

export type ActionState = { ok?: boolean; message?: string; fields?: Record<string, string>; values?: Record<string, unknown> } | null;

/** Turn FormData into a plain object; repeated keys become arrays; files are dropped. */
export function formObj(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION") || typeof v !== "string") continue;
    if (k in out) out[k] = Array.isArray(out[k]) ? [...(out[k] as unknown[]), v] : [out[k], v];
    else out[k] = v;
  }
  return out;
}

/**
 * Runs a mutation and maps domain errors to form state. Redirects happen after success
 * (outside try/catch, as Next.js requires).
 */
export async function act(fn: () => Promise<unknown>, opts: { success?: string; redirectTo?: string; revalidate?: string[]; values?: Record<string, unknown> } = {}): Promise<ActionState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof AppError) return { ok: false, message: e.message, fields: e.fields, values: opts.values };
    console.error(e);
    return { ok: false, message: "Something went wrong. Please try again.", values: opts.values };
  }
  for (const p of opts.revalidate ?? []) revalidatePath(p);
  if (opts.redirectTo) redirect(opts.redirectTo);
  return { ok: true, message: opts.success ?? "Saved" };
}

/** Convenience: parse FormData, run, and echo non-secret values back so the form keeps its input on error. */
export async function run(fd: FormData, fn: (input: Record<string, unknown>) => Promise<unknown>, opts: { success?: string; redirectTo?: string; revalidate?: string[] } = {}) {
  const input = formObj(fd);
  const values = Object.fromEntries(Object.entries(input).filter(([k]) => !/password|token/i.test(k)));
  return act(() => fn(input), { ...opts, values });
}
