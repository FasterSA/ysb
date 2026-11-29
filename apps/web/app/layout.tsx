import "./globals.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { settings, themes } from "@ysb/core";
import { mediaUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await settings.getAllSettings();
  const og = mediaUrl(s.seo.ogImageKey);
  const icon = mediaUrl(s.organisation.faviconKey);
  return {
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    title: { default: s.seo.defaultTitle, template: `%s · ${s.organisation.shortName}` },
    description: s.seo.defaultDescription,
    openGraph: { siteName: s.organisation.name, type: "website", ...(og ? { images: [og] } : {}) },
    icons: icon ? { icon } : { icon: "/icon.svg" },
  };
}
export const viewport: Viewport = { themeColor: "#006A4E", width: "device-width", initialScale: 1 };

/**
 * Brand theme overrides from Settings → Brand theme. With the default colour and font nothing is
 * emitted, so the shipped design is untouched. A custom colour regenerates the brand scale and the
 * brand-tinted surfaces (forest, mist) with color-mix, keeping the same relationships between shades.
 */
function themeCss(t: { brandColor: string; headingFont: string }) {
  const rules: string[] = [];
  const c = /^#[0-9a-f]{6}$/i.test(t.brandColor) ? t.brandColor.toLowerCase() : "#006a4e";
  if (c !== "#006a4e") {
    const mix = (pct: number, to: string) => `color-mix(in oklab, ${c} ${pct}%, ${to})`;
    rules.push(
      `--color-brand-50:${mix(7, "white")}`, `--color-brand-100:${mix(15, "white")}`, `--color-brand-200:${mix(30, "white")}`, `--color-brand-300:${mix(48, "white")}`,
      `--color-brand-400:${mix(70, "white")}`, `--color-brand-500:${mix(88, "white")}`, `--color-brand-600:${c}`, `--color-brand-700:${mix(84, "black")}`,
      `--color-brand-800:${mix(68, "black")}`, `--color-brand-900:${mix(54, "black")}`, `--color-brand-950:${mix(36, "black")}`,
      `--color-forest:${mix(34, "#05100c")}`, `--color-forest-800:${mix(44, "#05100c")}`, `--color-mist:${mix(5, "#f4f6f5")}`, `--color-mist-200:${mix(10, "#e6eae8")}`,
    );
  }
  if (t.headingFont === "hind") rules.push(`--font-display:"Hind Siliguri","Inter Variable",ui-sans-serif,system-ui,sans-serif`);
  if (t.headingFont === "inter") rules.push(`--font-display:"Inter Variable","Inter","Hind Siliguri",ui-sans-serif,system-ui,sans-serif`);
  return rules.length ? `:root{${rules.join(";")}}` : "";
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get("lang")?.value || "en";
  const [activeTheme, legacyTheme] = await Promise.all([themes.getActiveTheme("public"), settings.getSetting("theme")]);
  const css = activeTheme ? themes.themeToCss(activeTheme) : themeCss(legacyTheme);
  return (
    <html lang={lang} data-theme={activeTheme?.mode ?? "light"}>
      <body className="min-h-screen">
        {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
