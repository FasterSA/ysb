import Link from "next/link";
import { cms, publicUrl, storageMode } from "@ysb/core";
import { Alert, Card, CardHeader, EmptyState, PageTitle, Pagination, Stat, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, FSelect, Submit } from "@/components/form";
import { deleteMedia, replaceMedia, updateMedia, uploadMedia } from "@/app/actions/cms";
import { createMediaFolder, deleteMediaFolder } from "@/app/actions/platform";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Media library" };

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
const DEFAULT_CATEGORIES = ["General", "Events", "Campus", "Founders", "Partners", "Team", "Documents", "Brand"];

export default async function Media({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; type?: string; page?: string; open?: string }> }) {
  const actor = await requireAdmin("content.view");
  const sp = await searchParams;
  const [res, stats, folders] = await Promise.all([
    cms.searchMedia(actor, { q: sp.q?.slice(0, 80), category: sp.category, type: sp.type, page: Number(sp.page) || 1 }),
    cms.mediaStorageStats(actor),
    cms.listMediaFolders(actor),
  ]);
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...res.categories.map((c) => c.name)])].sort();
  const canUpload = actor.permissions.has("media.upload");
  const canManage = actor.permissions.has("media.manage");
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ q: sp.q, category: sp.category, type: sp.type, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `?${p}`;
  };
  const open = sp.open ? res.items.find((m) => m.id === sp.open) : null;
  const usage = open ? await cms.mediaUsage(open.key) : [];
  return (
    <>
      <PageTitle title="Digital Asset Management (Media library)" description="Images and PDF documents for pages, stories, team, partners and social sharing. Automatic optimization, SHA-256 duplicate tracking, folders, tags, and versioned replacement." />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total assets" value={stats.totalFiles} />
        <Stat label="Storage used" value={kb(stats.totalBytes)} />
        <Stat label="Images / PDFs" value={`${stats.images} / ${stats.docs}`} />
        <Stat label="Duplicate groups" value={stats.duplicateGroups} />
      </div>
      {canManage && (
        <Card className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ink-500 uppercase">Folders:</span>
              {folders.length ? folders.map((f) => (
                <span key={f.id} className="inline-flex items-center gap-1 rounded-md border border-ink-200 bg-ink-50 px-2 py-1">
                  {f.name} ({f._count.assets})
                  <ActionButton action={deleteMediaFolder} fields={{ id: f.id }} variant="ghost" className="inline">✕</ActionButton>
                </span>
              )) : <span className="text-ink-400">None yet</span>}
            </div>
            <ActionForm action={createMediaFolder} className="flex items-end gap-2" onSuccessReset>
              <FInput name="name" label="New folder" placeholder="e.g. Summit 2027" className="w-44" />
              <Submit size="sm" variant="outline">Add folder</Submit>
            </ActionForm>
          </div>
        </Card>
      )}
      {storageMode() === "local" && <Alert className="mb-4">Files are stored on the server disk. Configure S3-compatible storage (S3_* variables) for production scale and back up the storage directory.</Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          <form className="mb-4 flex flex-wrap items-end gap-2">
            <input name="q" defaultValue={sp.q} placeholder="Search by name, alt text or caption" aria-label="Search media" className="h-9 min-w-60 flex-1 rounded-lg border border-ink-300 bg-white px-3 text-sm" />
            <select name="category" defaultValue={sp.category ?? ""} aria-label="Category" className="h-9 rounded-lg border border-ink-300 bg-white px-2 text-sm">
              <option value="">All categories</option>
              {res.categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
            <select name="type" defaultValue={sp.type ?? ""} aria-label="Type" className="h-9 rounded-lg border border-ink-300 bg-white px-2 text-sm">
              <option value="">Images & documents</option>
              <option value="image">Images</option>
              <option value="document">Documents</option>
            </select>
            <button className="h-9 rounded-lg border border-ink-300 bg-white px-3 text-sm hover:bg-ink-50">Filter</button>
          </form>
          <p className="mb-3 text-sm text-ink-500">{res.total} item{res.total === 1 ? "" : "s"}</p>
          {res.items.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {res.items.map((m) => {
                const img = m.mimeType.startsWith("image/");
                return (
                  <Link key={m.id} href={qs({ open: m.id, page: sp.page })} scroll={false} className={`overflow-hidden rounded-[var(--radius-card)] border bg-white transition-colors hover:border-brand-400 ${open?.id === m.id ? "border-brand-600 ring-2 ring-brand-600/20" : "border-ink-200"}`}>
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={publicUrl(m.key)!} alt={m.alt ?? ""} loading="lazy" className="aspect-video w-full bg-ink-100 object-cover" />
                    ) : (
                      <span className="grid aspect-video w-full place-items-center bg-ink-50 text-sm font-semibold text-ink-500">PDF</span>
                    )}
                    <span className="block p-2 text-xs">
                      <span className="block truncate font-medium">{m.alt || m.fileName}</span>
                      <span className="text-ink-500">
                        {m.category} · {kb(m.sizeBytes)}
                        {m.width ? ` · ${m.width}×${m.height}` : ""}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState title="No media found" body={sp.q || sp.category || sp.type ? "Try a different search or filter." : "Upload the first file with the form."} />
          )}
          {res.pages > 1 && <div className="mt-6"><Pagination page={res.page} pages={res.pages} href={(p) => qs({ page: String(p) })} /></div>}
        </div>

        <div className="space-y-6">
          {open && (
            <Card>
              <CardHeader title="Details" description={`${open.fileName} · uploaded ${fmtDate(open.createdAt)} by ${open.uploadedBy.email}`} />
              <div className="space-y-4 p-5">
                <a href={publicUrl(open.key)!} target="_blank" className="block truncate font-mono text-xs text-brand-700">
                  {publicUrl(open.key)}
                </a>
                <p className="text-xs text-ink-500">{usage.length ? `Used in: ${usage.map((u) => `${u.where} (${u.count})`).join(", ")}` : "Not used anywhere yet."}</p>
                {(canManage || open.uploadedById === actor.id) && (
                  <>
                    <ActionForm action={updateMedia} className="space-y-3">
                      <input type="hidden" name="id" value={open.id} />
                      <FInput name="alt" label={open.mimeType.startsWith("image/") ? "Alt text" : "Title"} defaultValue={open.alt ?? ""} />
                      <FInput name="caption" label="Caption" defaultValue={open.caption ?? ""} />
                      <FSelect name="category" label="Category" options={categories.map((c) => ({ value: c, label: c }))} defaultValue={open.category} />
                      <Submit size="sm">Save details</Submit>
                    </ActionForm>
                    <ActionForm action={replaceMedia} className="space-y-2 border-t border-ink-100 pt-4" encType="multipart/form-data">
                      <input type="hidden" name="id" value={open.id} />
                      <FInput name="file" label="Replace file" type="file" accept={open.mimeType} hint="Same file type. Every page using it updates." />
                      <Submit size="sm" variant="outline">Replace</Submit>
                    </ActionForm>
                    <div className="border-t border-ink-100 pt-4">
                      <ActionButton action={deleteMedia} fields={{ id: open.id }} variant="danger" confirm={usage.length ? "This file is still in use, so it can't be deleted yet." : "Delete this file permanently?"} confirmLabel="Delete">
                        Delete
                      </ActionButton>
                    </div>
                  </>
                )}
              </div>
            </Card>
          )}
          {canUpload && (
            <Card>
              <CardHeader title="Upload" description="JPG, PNG, WebP or PDF · max 8 MB. Files are checked by their content, not just the extension." />
              <ActionForm action={uploadMedia} className="space-y-3 p-5" onSuccessReset encType="multipart/form-data">
                <FInput name="file" label="File" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
                <FInput name="alt" label="Alt text / title" hint="Required for images: describe what the picture shows." />
                <FInput name="caption" label="Caption" hint="Optional" />
                <FSelect name="category" label="Category" options={categories.map((c) => ({ value: c, label: c }))} defaultValue={sp.category ?? "General"} />
                <Submit size="sm">Upload</Submit>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
