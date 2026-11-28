import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Search } from "lucide-react";
import { content, members, settings } from "@ysb/core";
import { ButtonLink, Logo } from "@ysb/ui";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";
import { DesktopNav, MobileNav, type NavEntry } from "./nav-client";
import { setLang } from "@/app/actions/site";

type Item = { label: string; labelBn: string | null; href: string; description: string | null };

export async function Header() {
  const [primary, more, actor, org, lang, hdr, site] = await Promise.all([content.getMenu("primary"), content.getMenu("more"), getActor(), settings.getSetting("organisation"), cookies().then((c) => c.get("lang")?.value ?? "en"), settings.getSetting("header"), settings.getSetting("site")]);
  const unread = actor ? await members.unreadCount(actor.id) : 0;
  const bn = lang === "bn";
  const label = (i: Item) => (bn && i.labelBn ? i.labelBn : i.label);
  const child = (i: Item) => ({ href: i.href, label: label(i), description: i.description });

  const entries: NavEntry[] = primary.map((i) => ({ ...child(i), children: i.children.map(child) }));
  // Installs that still use the older flat "More" menu get it as one extra dropdown.
  if (more.length) entries.push({ href: more[0].href, label: bn ? "আরও" : "More", description: null, children: more.map(child) });

  const t = bn
    ? { login: "লগ ইন", join: hdr.ctaLabelBn || hdr.ctaLabel, dashboard: "ড্যাশবোর্ড", search: "খুঁজুন", menu: "মেনু", close: "বন্ধ করুন" }
    : { login: "Log in", join: hdr.ctaLabel, dashboard: "Dashboard", search: "Search", menu: "Open menu", close: "Close menu" };
  const joinHref = hdr.ctaHref || "/register";
  const joinExternal = /^https?:\/\//.test(joinHref);

  const langSwitch = !site.banglaEnabled ? null : (
    <form action={setLang}>
      <input type="hidden" name="lang" value={bn ? "en" : "bn"} />
      <button className="h-10 rounded-lg px-3 text-small font-medium text-ink-700 hover:bg-mist hover:text-ink-900" aria-label={bn ? "Switch to English" : "বাংলায় দেখুন (Switch to Bangla)"} lang={bn ? "en" : "bn"}>
        {bn ? "English" : "বাংলা"}
      </button>
    </form>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85">
      <div className="container-page flex h-[72px] items-center gap-6">
        <Link href="/" className="shrink-0 rounded-lg" aria-label={`${org.name} home`}>
          <Logo name={org.name} src={mediaUrl(org.logoKey)} size={36} wordmarkClassName="font-display text-[1.125rem] font-[620] tracking-normal [font-stretch:90%]" />
        </Link>
        <div className="flex flex-1 justify-center">
          <DesktopNav entries={entries} />
        </div>
        <div className="flex items-center gap-1">
          {hdr.showSearch && (
            <Link href="/search" className="rounded-lg p-2.5 text-ink-700 hover:bg-mist hover:text-ink-900" aria-label={t.search}>
              <Search className="size-5" />
            </Link>
          )}
          <div className="hidden xl:block">{langSwitch}</div>
          {actor ? (
            <>
              <Link href="/dashboard/notifications" className="relative rounded-lg p-2.5 text-ink-700 hover:bg-mist hover:text-ink-900" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
                <Bell className="size-5" />
                {unread > 0 && <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-white bg-signal" />}
              </Link>
              <ButtonLink href="/dashboard" className="ml-1 hidden sm:inline-flex">
                {t.dashboard}
              </ButtonLink>
            </>
          ) : (
            <>
              {hdr.showLogin && (
                <ButtonLink href="/login" variant="ghost" className="hidden xl:inline-flex">
                  {t.login}
                </ButtonLink>
              )}
              {t.join && (
                <ButtonLink href={joinHref} className="ml-1 hidden sm:inline-flex" {...(joinExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {t.join}
                </ButtonLink>
              )}
            </>
          )}
          <MobileNav entries={entries} signedIn={!!actor} labels={t} langSwitch={langSwitch} joinHref={joinHref} showLogin={hdr.showLogin} showSearch={hdr.showSearch} />
        </div>
      </div>
    </header>
  );
}
