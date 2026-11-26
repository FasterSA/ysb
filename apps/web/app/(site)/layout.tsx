import { content, settings } from "@ysb/core";
import Link from "next/link";
import { LogoMark } from "@ysb/ui";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getActor } from "@/lib/session";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, announcement, actor] = await Promise.all([settings.getSetting("site"), content.getActiveAnnouncement(), getActor()]);
  if (site.maintenanceMode && !actor?.isStaff) {
    return (
      <main id="main" className="site grid min-h-screen place-items-center bg-mist px-6 text-center">
        <div className="max-w-md">
          <LogoMark size={48} className="mx-auto" />
          <h1 className="display-3 mt-6">Scheduled maintenance</h1>
          <p className="mt-3 text-body text-ink-600">{site.maintenanceMessage}</p>
        </div>
      </main>
    );
  }
  const tone =
    {
      info: "on-dark bg-forest text-white",
      success: "on-dark bg-brand-700 text-white",
      warning: "bg-mustard-100 text-mustard-800",
    }[announcement?.tone ?? "info"] ?? "on-dark bg-forest text-white";
  return (
    <div className="site flex min-h-screen flex-col">
      {announcement && (
        <div className={`${tone} text-small`} role="region" aria-label="Announcement">
          <div className="container-page flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2.5 text-center">
            <span>{announcement.message}</span>
            {announcement.linkHref && (
              <Link href={announcement.linkHref} className="font-semibold underline decoration-1 underline-offset-4 hover:decoration-2">
                {announcement.linkLabel ?? "Learn more"}
              </Link>
            )}
          </div>
        </div>
      )}
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
