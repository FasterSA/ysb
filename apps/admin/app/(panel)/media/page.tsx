import { prisma } from "@ysb/db";
import { publicUrl, storageMode } from "@ysb/core";
import { Alert, Card, CardHeader, PageTitle, fmtDate } from "@ysb/ui";
import { ActionForm, FInput, Submit } from "@/components/form";
import { uploadMedia } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Media library" };
export default async function Media() {
  await requireAdmin("media.upload");
  const list = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 120 });
  return (
    <>
      <PageTitle title="Media library" description="Images for page sections, logos, banners, team photos and Open Graph." />
      {storageMode() === "local" && <Alert className="mb-4">Files are stored on the server disk. Configure S3-compatible storage (S3_* variables) for production scale and back up the storage directory.</Alert>}
      <Card className="mb-6">
        <CardHeader title="Upload image" description="JPG, PNG or WebP · max 3 MB. Files are type-checked by content, not just extension." />
        <ActionForm action={uploadMedia} className="flex flex-wrap items-end gap-3 p-5" onSuccessReset>
          <FInput name="file" label="File" type="file" accept="image/jpeg,image/png,image/webp" required />
          <FInput name="alt" label="Description (alt text)" />
          <Submit size="md">Upload</Submit>
        </ActionForm>
      </Card>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((m) => (
          <Card key={m.id} className="overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicUrl(m.key)!} alt={m.alt ?? ""} className="aspect-video w-full bg-ink-100 object-cover" />
            <div className="p-2 text-xs"><p className="truncate font-medium">{m.alt || m.fileName}</p><p className="text-ink-500">{Math.round(m.sizeBytes / 1024)} KB · {fmtDate(m.createdAt)}</p></div>
          </Card>
        ))}
      </div>
    </>
  );
}
