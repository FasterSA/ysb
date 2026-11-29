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

export function SectionEditor({
  action,
  sectionId,
  pageId,
  fields,
  initial,
  initialStyles,
  enableStyles = false,
  media,
  blocks = [],
  canPublish = true,
  extra,
  publishLabel = "Save & publish",
  hideDraft,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  sectionId: string;
  pageId?: string;
  fields: FieldSpec[];
  initial: Data;
  initialStyles?: Record<string, unknown>;
  enableStyles?: boolean;
  media: Media[];
  blocks?: BlockOption[];
  canPublish?: boolean;
  extra?: React.ReactNode;
  publishLabel?: string;
  hideDraft?: boolean;
}) {
  const [data, setData] = useState<Data>(initial);
  const [styles, setStyles] = useState<Record<string, unknown>>(initialStyles ?? {});
  const [tab, setTab] = useState<"content" | "style">("content");
  const [history, setHistory] = useState<{ data: Data; styles: Record<string, unknown> }[]>([{ data: initial, styles: initialStyles ?? {} }]);
  const [histIdx, setHistIdx] = useState(0);
  const [state, formAction, pending] = useActionState(action, null);

  const pushState = (nextData: Data, nextStyles: Record<string, unknown>) => {
    setData(nextData);
    setStyles(nextStyles);
    setHistory((h) => [...h.slice(0, histIdx + 1), { data: nextData, styles: nextStyles }].slice(-25));
    setHistIdx((i) => Math.min(i + 1, 24));
  };
  const undo = () => {
    if (histIdx <= 0) return;
    const prev = history[histIdx - 1];
    setHistIdx(histIdx - 1);
    setData(prev.data);
    setStyles(prev.styles);
  };
  const redo = () => {
    if (histIdx >= history.length - 1) return;
    const next = history[histIdx + 1];
    setHistIdx(histIdx + 1);
    setData(next.data);
    setStyles(next.styles);
  };

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={sectionId} />
      {pageId && <input type="hidden" name="pageId" value={pageId} />}
      {extra}
      <input type="hidden" name="data" value={JSON.stringify(data)} />
      {enableStyles && <input type="hidden" name="styles" value={JSON.stringify(styles)} />}
      {state?.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 pb-2">
        {enableStyles ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => setTab("content")} className={`rounded-md px-2.5 py-1 text-xs font-medium ${tab === "content" ? "bg-brand-50 text-brand-800" : "text-ink-600 hover:bg-ink-100"}`}>
              Content
            </button>
            <button type="button" onClick={() => setTab("style")} className={`rounded-md px-2.5 py-1 text-xs font-medium ${tab === "style" ? "bg-brand-50 text-brand-800" : "text-ink-600 hover:bg-ink-100"}`}>
              Style & layout
            </button>
          </div>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1">
          <button type="button" onClick={undo} disabled={histIdx <= 0} className="rounded px-2 py-1 text-xs text-ink-600 hover:bg-ink-100 disabled:opacity-40">
            ↶ Undo
          </button>
          <button type="button" onClick={redo} disabled={histIdx >= history.length - 1} className="rounded px-2 py-1 text-xs text-ink-600 hover:bg-ink-100 disabled:opacity-40">
            ↷ Redo
          </button>
        </div>
      </div>

      {tab === "content" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {fields.map((f) => (
            <div key={f.name} className={f.type === "list" || f.type === "textarea" || f.type === "markdown" ? "md:col-span-2" : ""}>
              <FieldEditor f={f} value={data[f.name]} onChange={(v) => pushState({ ...data, [f.name]: v }, styles)} media={media} blocks={blocks} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 rounded-lg bg-ink-50/70 p-4 md:grid-cols-2">
          <Field label="Surface background" name={`st-surface-${sectionId}`}>
            <Select value={String(styles.surface ?? "auto")} onChange={(e) => pushState(data, { ...styles, surface: e.target.value })}>
              <option value="auto">Automatic (alternating)</option>
              <option value="paper">Paper (white)</option>
              <option value="mist">Mist (soft tint)</option>
              <option value="forest">Forest (dark)</option>
              <option value="brand">Brand green</option>
            </Select>
          </Field>
          <Field label="Vertical spacing" name={`st-pad-${sectionId}`}>
            <Select value={String(styles.paddingY ?? "default")} onChange={(e) => pushState(data, { ...styles, paddingY: e.target.value })}>
              <option value="default">Default</option>
              <option value="none">None (0px)</option>
              <option value="sm">Compact</option>
              <option value="lg">Spacious</option>
            </Select>
          </Field>
          <Field label="Text alignment" name={`st-align-${sectionId}`}>
            <Select value={String(styles.textAlign ?? "left")} onChange={(e) => pushState(data, { ...styles, textAlign: e.target.value })}>
              <option value="left">Left (default)</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Custom BG (#hex)" name={`st-bg-${sectionId}`}>
              <Input value={String(styles.bgColor ?? "")} placeholder="#ffffff" onChange={(e) => pushState(data, { ...styles, bgColor: e.target.value })} />
            </Field>
            <Field label="Custom text (#hex)" name={`st-tx-${sectionId}`}>
              <Input value={String(styles.textColor ?? "")} placeholder="#101828" onChange={(e) => pushState(data, { ...styles, textColor: e.target.value })} />
            </Field>
          </div>
          <Checkbox label="Hide on mobile screens" checked={!!styles.hideMobile} onChange={(e) => pushState(data, { ...styles, hideMobile: e.target.checked })} />
          <Checkbox label="Hide on desktop screens" checked={!!styles.hideDesktop} onChange={(e) => pushState(data, { ...styles, hideDesktop: e.target.checked })} />
        </div>
      )}

      <div className="flex gap-2">
        {!hideDraft && <Button type="submit" name="publish" value="0" variant="outline" size="sm" disabled={pending}>Save draft</Button>}
        {canPublish && <Button type="submit" name="publish" value="1" size="sm" disabled={pending}>{publishLabel}</Button>}
      </div>
    </form>
  );
}
