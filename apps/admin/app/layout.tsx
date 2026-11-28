import "./globals.css";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "YSB Admin", template: "%s · YSB Admin" }, robots: { index: false, follow: false }, icons: { icon: "/icon.svg" } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink-50 text-[14px]">{children}</body>
    </html>
  );
}
