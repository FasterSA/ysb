import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { randomToken } from "./crypto";
import { AppError } from "./errors";

/**
 * File storage. Uses S3-compatible storage (Cloudflare R2, AWS S3, MinIO…) when configured,
 * otherwise a local directory on the server (fine for a single VPS; back it up).
 * Public assets (logos, photos, banners) and private files (verification documents) are
 * always kept in separate buckets/directories. Private files are only served through an
 * authenticated, permission-checked route.
 */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_DOC_BYTES = 5 * 1024 * 1024;

export function storageMode(): "s3" | "local" {
  return env.s3.endpoint && env.s3.accessKeyId && env.s3.secretAccessKey && env.s3.publicBucket && env.s3.privateBucket ? "s3" : "local";
}

let s3: S3Client | null = null;
function client() {
  s3 ??= new S3Client({
    region: env.s3.region,
    endpoint: env.s3.endpoint,
    credentials: { accessKeyId: env.s3.accessKeyId!, secretAccessKey: env.s3.secretAccessKey! },
    forcePathStyle: true,
  });
  return s3;
}

/** Checks magic bytes so a renamed executable can't pass as a PDF/image. */
export function sniffMime(buf: Buffer): string | null {
  if (buf.subarray(0, 4).toString() === "%PDF") return "application/pdf";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function putFile(opts: { data: Buffer; visibility: "public" | "private"; folder: string; allowed: string[]; maxBytes: number }) {
  const { data, visibility, folder, allowed, maxBytes } = opts;
  if (data.length === 0) throw new AppError("File is empty");
  if (data.length > maxBytes) throw new AppError(`File is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`);
  const mime = sniffMime(data);
  if (!mime || !allowed.includes(mime)) throw new AppError("This file type is not allowed");
  const key = `${folder.replace(/[^a-z0-9/_-]/gi, "")}/${new Date().toISOString().slice(0, 7)}/${randomToken(16)}.${EXT[mime]}`;
  if (storageMode() === "s3") {
    await client().send(
      new PutObjectCommand({
        Bucket: visibility === "public" ? env.s3.publicBucket : env.s3.privateBucket,
        Key: key,
        Body: data,
        ContentType: mime,
        CacheControl: visibility === "public" ? "public, max-age=31536000, immutable" : "private, no-store",
      }),
    );
  } else {
    const full = path.resolve(env.localStorageDir, visibility, key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
  }
  return { key, mime, size: data.length };
}

/** Public URL for a public asset key. Local mode is served by the web app at /media/... */
export function publicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  if (storageMode() === "s3" && env.s3.publicBaseUrl) return `${env.s3.publicBaseUrl.replace(/\/$/, "")}/${key}`;
  return `${env.appUrl}/media/${key}`;
}

export async function readLocal(visibility: "public" | "private", key: string): Promise<Buffer> {
  const base = path.resolve(env.localStorageDir, visibility);
  const full = path.resolve(base, key);
  if (!full.startsWith(base + path.sep)) throw new AppError("Invalid path", 400);
  return readFile(full);
}

/** Short-lived signed URL (S3) or null in local mode (caller streams the file instead). */
export async function privateSignedUrl(key: string, seconds = 120): Promise<string | null> {
  if (storageMode() !== "s3") return null;
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: env.s3.privateBucket, Key: key }), { expiresIn: seconds });
}

export async function deleteFile(visibility: "public" | "private", key: string) {
  if (storageMode() === "s3") {
    await client().send(new DeleteObjectCommand({ Bucket: visibility === "public" ? env.s3.publicBucket : env.s3.privateBucket, Key: key }));
  } else {
    await unlink(path.resolve(env.localStorageDir, visibility, key)).catch(() => undefined);
  }
}
