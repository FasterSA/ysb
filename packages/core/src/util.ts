import { randomBytes } from "node:crypto";

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item"
  );
}

export async function uniqueSlug(base: string, exists: (s: string) => Promise<boolean>) {
  let s = base;
  for (let i = 2; await exists(s); i++) s = `${base}-${i}`;
  return s;
}

export function ticketCode() {
  return "YSB-" + randomBytes(5).toString("hex").toUpperCase();
}

export function certificateCode() {
  return "CERT-" + randomBytes(6).toString("hex").toUpperCase();
}

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; pages: number };

export function paginate(page?: number | string, pageSize = 24) {
  const p = Math.max(1, Number(page) || 1);
  return { skip: (p - 1) * pageSize, take: pageSize, page: p, pageSize };
}

export function toPage<T>(items: T[], total: number, page: number, pageSize: number): Page<T> {
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Escape a value for CSV (RFC 4180) and neutralise spreadsheet formula injection. */
export function csv(rows: (string | number | null | undefined | Date)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          let s = v instanceof Date ? v.toISOString() : v == null ? "" : String(v);
          if (/^[=+\-@]/.test(s)) s = "'" + s;
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}
