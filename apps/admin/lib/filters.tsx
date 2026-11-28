import { Button } from "@ysb/ui";
export function AdminFilters({ action, fields, values }: { action: string; fields: ({ name: string; placeholder?: string } | { name: string; label: string; options: { value: string; label: string }[] })[]; values: Record<string, string | undefined> }) {
  return (
    <form action={action} className="mb-4 flex flex-wrap items-end gap-2">
      {fields.map((f) =>
        "options" in f ? (
          <select key={f.name} name={f.name} aria-label={f.label} defaultValue={values[f.name] ?? ""} className="h-9 rounded-md border border-ink-300 bg-white px-2 text-sm">
            <option value="">{f.label}: all</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : (
          <input key={f.name} name={f.name} aria-label={f.placeholder} placeholder={f.placeholder} defaultValue={values[f.name] ?? ""} className="h-9 w-64 rounded-md border border-ink-300 bg-white px-3 text-sm" />
        ),
      )}
      <Button type="submit" size="sm" variant="navy">Filter</Button>
    </form>
  );
}
export function qs(params: Record<string, string | undefined>, patch: Record<string, string | number>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v !== undefined && v !== "") u.set(k, String(v));
  return `?${u}`;
}
