"use client";
import { useId, useRef, useState } from "react";
import { Bold, Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote } from "lucide-react";
import { Markdown, cn } from "@ysb/ui";

export type MediaOption = { key: string; url: string; name: string; isImage?: boolean };

/**
 * Rich-text editor for CMS content. Stores Markdown (no raw HTML, so pasted scripts can't run);
 * the toolbar inserts formatting and media, and Preview shows exactly what the website renders.
 */
export function MarkdownEditor({
  name,
  label,
  hint,
  required,
  rows = 14,
  defaultValue,
  value,
  onChange,
  media = [],
  error,
}: {
  name?: string;
  label: string;
  hint?: string;
  required?: boolean;
  rows?: number;
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  media?: MediaOption[];
  error?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [inner, setInner] = useState(defaultValue ?? "");
  const text = value ?? inner;
  const set = (v: string) => (onChange ? onChange(v) : setInner(v));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [picking, setPicking] = useState(false);
  const images = media.filter((m) => m.isImage !== false);

  const apply = (fn: (sel: string) => { text: string; select?: [number, number] }, linePrefix = false) => {
    const ta = ref.current;
    if (!ta) return;
    let [a, b] = [ta.selectionStart, ta.selectionEnd];
    if (linePrefix) {
      a = text.lastIndexOf("\n", a - 1) + 1;
      const e = text.indexOf("\n", b);
      b = e === -1 ? text.length : e;
    }
    const r = fn(text.slice(a, b));
    const next = text.slice(0, a) + r.text + text.slice(b);
    set(next);
    requestAnimationFrame(() => {
      ta.focus();
      const [s, e] = r.select ? [a + r.select[0], a + r.select[1]] : [a + r.text.length, a + r.text.length];
      ta.setSelectionRange(s, e);
    });
  };
  const wrap = (l: string, r = l, placeholder = "text") => apply((sel) => ({ text: `${l}${sel || placeholder}${r}`, select: [l.length, l.length + (sel || placeholder).length] }));
  const prefix = (p: string | ((i: number) => string)) => apply((sel) => ({ text: (sel || "Item").split("\n").map((ln, i) => `${typeof p === "string" ? p : p(i)}${ln.replace(/^(#{1,3}\s|>\s?|[-*]\s|\d+\.\s)/, "")}`).join("\n") }), true);
  const block = (snippet: string) => apply(() => ({ text: `\n\n${snippet}\n\n` }));
  const local = (url: string) => {
    try {
      const u = new URL(url);
      return u.protocol === "https:" ? url : u.pathname;
    } catch {
      return url;
    }
  };

  const tools = [
    { label: "Heading", icon: Heading2, run: () => prefix("## ") },
    { label: "Subheading", icon: Heading3, run: () => prefix("### ") },
    { label: "Bold", icon: Bold, run: () => wrap("**") },
    { label: "Italic", icon: Italic, run: () => wrap("*") },
    { label: "Link", icon: Link2, run: () => apply((sel) => ({ text: `[${sel || "link text"}](https://)`, select: [(sel || "link text").length + 3, (sel || "link text").length + 11] })) },
    { label: "Bulleted list", icon: List, run: () => prefix("- ") },
    { label: "Numbered list", icon: ListOrdered, run: () => prefix((i) => `${i + 1}. `) },
    { label: "Quote", icon: Quote, run: () => prefix("> ") },
    { label: "Divider", icon: Minus, run: () => block("---") },
  ];

  return (
    <div>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-ink-900">
          {label}
          {required && <span className="text-red-600"> *</span>}
        </label>
        <div role="tablist" className="flex rounded-md bg-ink-100 p-0.5 text-xs">
          {(["write", "preview"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("rounded px-2.5 py-1 font-medium capitalize", tab === t ? "bg-white text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900")}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("overflow-hidden rounded-lg border bg-white", error ? "border-red-500" : "border-ink-300 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20")}>
        {tab === "write" && (
          <div className="flex flex-wrap items-center gap-0.5 border-b border-ink-200 bg-ink-50 px-1.5 py-1" role="toolbar" aria-label={`${label} formatting`}>
            {tools.map((t) => (
              <button key={t.label} type="button" title={t.label} aria-label={t.label} onClick={t.run} className="grid size-8 place-items-center rounded text-ink-600 hover:bg-white hover:text-ink-900">
                <t.icon className="size-4" aria-hidden />
              </button>
            ))}
            {images.length > 0 && (
              <span className="relative">
                <button type="button" title="Insert image" aria-label="Insert image" aria-expanded={picking} onClick={() => setPicking((v) => !v)} className="grid size-8 place-items-center rounded text-ink-600 hover:bg-white hover:text-ink-900">
                  <ImageIcon className="size-4" aria-hidden />
                </button>
                {picking && (
                  <span className="absolute top-9 left-0 z-20 grid max-h-72 w-80 grid-cols-3 gap-1.5 overflow-y-auto rounded-lg border border-ink-200 bg-white p-2 shadow-lg">
                    {images.slice(0, 60).map((m) => (
                      <button key={m.key} type="button" title={m.name} onClick={() => { setPicking(false); block(`![${m.name.replace(/[[\]]/g, "")}](${local(m.url)})`); }} className="overflow-hidden rounded border border-ink-200 hover:border-brand-500">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt={m.name} className="aspect-square w-full object-cover" />
                      </button>
                    ))}
                  </span>
                )}
              </span>
            )}
          </div>
        )}
        {tab === "write" ? (
          <textarea ref={ref} id={id} rows={rows} value={text} onChange={(e) => set(e.target.value)} aria-invalid={!!error || undefined} className="block w-full resize-y border-0 px-3 py-2 font-mono text-[13px] leading-relaxed text-ink-900 focus:ring-0 focus:outline-none" />
        ) : (
          <div className="min-h-40 px-4 py-3 text-sm">{text.trim() ? <Markdown source={text} /> : <p className="text-ink-400">Nothing to preview yet.</p>}</div>
        )}
      </div>
      {name && <input type="hidden" name={name} value={text} />}
      {error ? <p className="mt-1 text-[13px] text-red-600">{error}</p> : <p className="mt-1 text-[13px] text-ink-500">{hint ?? "Use the toolbar for headings, lists, links, quotes and images. Preview shows how it will look."} · {text.length.toLocaleString()} characters</p>}
    </div>
  );
}
