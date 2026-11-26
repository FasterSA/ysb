import "./globals.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { settings } from "@ysb/core";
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get("lang")?.value === "bn" ? "bn" : "en";
  return (
    <html lang={lang}>
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
