"use client";
import { useActionState, useId, useState } from "react";
import type { FieldSpec } from "@ysb/core/src/cms-types";
import { Alert, Button, Checkbox, Field, Input, Select, Textarea } from "@ysb/ui";
import type { ActionState } from "@/lib/action";
import { MarkdownEditor } from "./markdown-editor";

type Data = Record<string, unknown>;
type Media = { key: string; url: string; name: string; isImage?: boolean };
export type BlockOption = { id: string; name: string; type: string };

function FieldEditor({ f, value, onChange, media, blocks = [] }: { f: FieldSpec; value: unknown; onChange: (v: unknown) => void; media: Media[]; blocks?: BlockOption[] }) {
  const id = `f-${f.name}-${useId().replace(/:/g, "")}`;
  if (f.type === "list") {
    const items = (Array.isArray(value) ? value : []) as Data[];
    const set = (i: number, k: string, v: unknown) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
    const move = (i: number, d: number) => {
      const n = [...items];
      const j = i + d;
      if (j < 0 || j >= n.length) return;
      [n[i], n[j]] = [n[j], n[i]];
      onChange(n);
    };
    return (
      <fieldset className="rounded-lg border border-ink-200 p-3">
        <legend className="px-1 text-sm font-medium">{f.label}</legend>
        <div className="space-y-3">
          {items.map((it, i) => (
            <div key={i} className="rounded-md bg-ink-50 p-3">
              <div className="mb-2 flex items-center justify-between text-xs text-ink-500">
                <span>{f.itemLabel} {i + 1}</span>
                <span className="flex gap-1">
                  <button type="button" className="rounded px-1.5 hover:bg-ink-200" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button type="button" className="rounded px-1.5 hover:bg-ink-200" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button type="button" className="rounded px-1.5 text-red-600 hover:bg-red-50" onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove</button>
                </span>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {f.fields.map((sf) => <FieldEditor key={sf.name} f={sf} value={it[sf.name]} onChange={(v) => set(i, sf.name, v)} media={media} blocks={blocks} />)}
              </div>
            </div>
          ))}
        </div>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => onChange([...items, {}])}>Add {f.itemLabel.toLowerCase()}</Button>
      </fieldset>
    );
  }
  const v = value ?? "";
  if (f.type === "markdown") return <MarkdownEditor label={f.label} value={String(v)} onChange={onChange} media={media} rows={10} hint={f.help} />;
  if (f.type === "document")
    return (
      <Field label={f.label} name={id} hint={f.help}>
        <Select id={id} value={String(v)} onChange={(e) => onChange(e.target.value)}>
          <option value="">— none —</option>
          {media.filter((m) => m.isImage === false).map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
        </Select>
      </Field>
    );
  if (f.type === "block")
    return (
      <Field label={f.label} name={id} hint={blocks.length ? "Edit the block itself under Content → Reusable blocks." : "Create a block under Content → Reusable blocks first."}>
        <Select id={id} value={String(v)} onChange={(e) => onChange(e.target.value)}>
          <option value="">— choose a block —</option>
          {blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      </Field>
    );
  if (f.type === "textarea") return <Field label={f.label} name={id} hint={f.help}><Textarea id={id} rows={4} value={String(v)} onChange={(e) => onChange(e.target.value)} /></Field>;
  if (f.type === "boolean") return <Checkbox label={f.label} checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (f.type === "select") return <Field label={f.label} name={id}><Select id={id} value={String(v)} onChange={(e) => onChange(e.target.value)}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>;
  if (f.type === "number") return <Field label={f.label} name={id}><Input id={id} type="number" min={0} max={100} value={String(v)} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} /></Field>;
  if (f.type === "image")
    return (
      <Field label={f.label} name={id} hint="Choose from the media library (upload in Media)">
        <div className="flex items-center gap-2">
          <Select id={id} value={String(v)} onChange={(e) => onChange(e.target.value)}>
            <option value="">— none —</option>
            {media.filter((m) => m.isImage !== false).map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
          </Select>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {v ? <img src={media.find((m) => m.key === v)?.url} alt="" className="size-10 rounded border border-ink-200 object-cover" /> : null}
        </div>
      </Field>
    );
  return <Field label={f.label} name={id} hint={f.help} required={"required" in f && f.required}><Input id={id} value={String(v)} onChange={(e) => onChange(e.target.value)} /></Field>;
}

export function SectionEditor({ action, sectionId, pageId, fields, initial, media, blocks = [], canPublish = true, extra, publishLabel = "Save & publish", hideDraft }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; sectionId: string; pageId?: string; fields: FieldSpec[]; initial: Data; media: Media[]; blocks?: BlockOption[]; canPublish?: boolean; extra?: React.ReactNode; publishLabel?: string; hideDraft?: boolean }) {
  const [data, setData] = useState<Data>(initial);
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={sectionId} />
      {pageId && <input type="hidden" name="pageId" value={pageId} />}
      {extra}
      <input type="hidden" name="data" value={JSON.stringify(data)} />
      {state?.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={f.type === "list" || f.type === "textarea" || f.type === "markdown" ? "md:col-span-2" : ""}>
            <FieldEditor f={f} value={data[f.name]} onChange={(v) => setData((d) => ({ ...d, [f.name]: v }))} media={media} blocks={blocks} />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        {!hideDraft && <Button type="submit" name="publish" value="0" variant="outline" size="sm" disabled={pending}>Save draft</Button>}
        {canPublish && <Button type="submit" name="publish" value="1" size="sm" disabled={pending}>{publishLabel}</Button>}
      </div>
    </form>
  );
}
