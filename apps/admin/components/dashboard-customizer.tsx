"use client";
import { useActionState, useState } from "react";
import { Alert, Button } from "@ysb/ui";
import type { WidgetConfig } from "@ysb/core/src/services/automation";
import { saveDashboardLayout } from "@/app/actions/platform";

export function DashboardCustomizer({
  initial,
  catalog,
}: {
  initial: WidgetConfig[];
  catalog: { type: string; label: string; description: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [widgets, setWidgets] = useState<WidgetConfig[]>(initial);
  const [state, formAction, pending] = useActionState(saveDashboardLayout, null);
  const labelMap = new Map(catalog.map((c) => [c.type, c.label]));

  const toggle = (id: string) => setWidgets((w) => w.map((x) => (x.id === id ? { ...x, visible: !x.visible } : x)));
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= widgets.length) return;
    const copy = [...widgets];
    [copy[idx], copy[j]] = [copy[j], copy[idx]];
    setWidgets(copy);
  };

  return (
    <div className="relative">
      <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)}>
        {open ? "Close customizer" : "Customize dashboard"}
      </Button>
      {open && (
        <div className="mt-3 rounded-xl border border-ink-200 bg-white p-4 shadow-lg">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Your dashboard widgets (saved per user)</p>
          {state?.message && <Alert tone={state.ok ? "success" : "error"} className="mb-3">{state.message}</Alert>}
          <ul className="space-y-1.5 text-sm">
            {widgets.map((w, i) => (
              <li key={w.id} className="flex items-center justify-between gap-2 rounded-lg border border-ink-100 bg-ink-50/70 px-3 py-1.5">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={w.visible} onChange={() => toggle(w.id)} />
                  <span className={w.visible ? "font-medium" : "text-ink-400 line-through"}>{labelMap.get(w.type) ?? w.type}</span>
                </label>
                <span className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} className="rounded px-1.5 text-xs hover:bg-ink-200" aria-label="Move up">↑</button>
                  <button type="button" onClick={() => move(i, 1)} className="rounded px-1.5 text-xs hover:bg-ink-200" aria-label="Move down">↓</button>
                </span>
              </li>
            ))}
          </ul>
          <form action={formAction} className="mt-3 flex justify-end">
            <input type="hidden" name="widgets" value={JSON.stringify(widgets)} />
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save layout"}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
