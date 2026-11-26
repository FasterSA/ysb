import { settings } from "@ysb/core";
import { api } from "@/lib/api";
export const GET = api(async () => {
  const s = await settings.getAllSettings();
  return { organisation: s.organisation, contact: s.contact, social: s.social, seo: s.seo, registration: { open: s.registration.open } };
});
