import { publicUrl } from "@ysb/core";
/** Resolve a stored public media key to a URL (S3 public base or /media route). */
export const mediaUrl = (key?: string | null) => {
  const u = publicUrl(key);
  if (!u) return null;
  // Local storage is served by this app; use a relative path so it works behind any domain.
  return u.replace(/^https?:\/\/[^/]+\/media\//, "/media/");
};
