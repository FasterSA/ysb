"use client";
import { useRef, useState, useTransition } from "react";
import { reorderSections } from "@/app/actions/cms";
import { Button } from "@ysb/ui";

export function DragDropSectionList({
  pageId,
  canReorder,
  items,
}: {
  pageId: string;
  canReorder: boolean;
  items: { id: string; node: React.ReactNode }[];
}) {
  const [order, setOrder] = useState(items.map((i) => i.id));
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Keep order in sync when server adds/removes sections.
  const itemIds = items.map((i) => i.id);
  const syncedOrder = [...order.filter((id) => itemIds.includes(id)), ...itemIds.filter((id) => !order.includes(id))];
  const map = new Map(items.map((i) => [i.id, i.node]));

  const onDrop = (targetId: string) => {
    if (!canReorder || !dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const next = [...syncedOrder];
    const from = next.indexOf(dragId);
    const to = next.indexOf(targetId);
    if (from < 0 || to < 0) return;
    next.splice(from, 1);
    next.splice(to, 0, dragId);
    setOrder(next);
    setDragId(null);
    setOverId(null);
    setStatus("Saving order…");
    startTransition(async () => {
      const res = await reorderSections(pageId, next);
      setStatus(res?.ok ? "Section order saved" : res?.message ?? "Failed to save order");
    });
  };

  return (
    <div className="space-y-3">
      {canReorder && (
        <div className="flex items-center justify-between text-xs text-ink-500">
          <span>Drag any section card by its handle to reorder visually.</span>
          {status && <span className={pending ? "text-ink-500" : "font-medium text-brand-700"}>{status}</span>}
        </div>
      )}
      {syncedOrder.map((id) => (
        <div
          key={id}
          draggable={canReorder}
          onDragStart={(e) => {
            setDragId(id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => {
            if (!canReorder) return;
            e.preventDefault();
            if (overId !== id) setOverId(id);
          }}
          onDragLeave={() => {
            if (overId === id) setOverId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            onDrop(id);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          className={`transition-all ${dragId === id ? "opacity-50" : ""} ${overId === id && dragId !== id ? "ring-2 ring-brand-600 rounded-[var(--radius-card)]" : ""}`}
        >
          {map.get(id)}
        </div>
      ))}
    </div>
  );
}

const DEVICES = [
  { key: "desktop", label: "Desktop (1280px)", width: "100%" },
  { key: "tablet", label: "Tablet (768px)", width: "768px" },
  { key: "mobile", label: "Mobile (390px)", width: "390px" },
] as const;

export function DevicePreviewButton({ previewUrl, title }: { previewUrl: string; title: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [device, setDevice] = useState<(typeof DEVICES)[number]["key"]>("desktop");
  const [open, setOpen] = useState(false);
  const current = DEVICES.find((d) => d.key === device) ?? DEVICES[0];

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setOpen(true);
          dlg.current?.showModal();
        }}
      >
        Responsive preview
      </Button>
      <dialog
        ref={dlg}
        onClose={() => setOpen(false)}
        className="m-auto h-[90vh] w-[96vw] max-w-[1440px] rounded-2xl border border-ink-200 p-0 shadow-2xl backdrop:bg-navy/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-white px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{title} — Preview</span>
              <a href={previewUrl} target="_blank" rel="noopener" className="text-xs text-brand-700 underline">
                Open in new tab ↗
              </a>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-ink-100 p-1">
              {DEVICES.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setDevice(d.key)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${device === d.key ? "bg-white text-ink-900 shadow-xs" : "text-ink-600 hover:text-ink-900"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="ghost" onClick={() => dlg.current?.close()}>
              Close ✕
            </Button>
          </div>
          <div className="flex flex-1 justify-center overflow-auto bg-ink-100 p-4">
            {open && (
              <iframe
                src={previewUrl}
                title={`${title} preview`}
                style={{ width: current.width }}
                className="h-full max-w-full rounded-xl border border-ink-300 bg-white shadow-lg transition-all"
              />
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
