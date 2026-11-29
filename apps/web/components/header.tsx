import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Search } from "lucide-react";
import { content, i18n, members, settings } from "@ysb/core";
import { ButtonLink, Logo } from "@ysb/ui";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";
import { DesktopNav, MobileNav, type NavEntry } from "./nav-client";
import { setLang } from "@/app/actions/site";

type Item = { label: string; labelBn: string | null; href: string; description: string | null };

export async function Header() {
  const [primary, more, actor, org, lang, hdr, site, enabledLangs] = await Promise.all([
    content.getMenu("primary"),
    content.getMenu("more"),
    getActor(),
    settings.getSetting("organisation"),
    cookies().then((c) => c.get("lang")?.value ?? "en"),
    settings.getSetting("header"),
    settings.getSetting("site"),
    i18n.listLanguages(true),
  ]);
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

  const otherLangs = enabledLangs.filter((l) => l.code !== lang);
  const langSwitch =
    !site.banglaEnabled && enabledLangs.length <= 1 ? null : enabledLangs.length <= 2 ? (
      <form action={setLang}>
        <input type="hidden" name="lang" value={otherLangs[0]?.code ?? (bn ? "en" : "bn")} />
        <button className="h-10 rounded-lg px-3 text-small font-medium text-ink-700 hover:bg-mist hover:text-ink-900" aria-label="Switch language">
          {otherLangs[0]?.nativeName ?? (bn ? "English" : "বাংলা")}
        </button>
      </form>
    ) : (
      <details className="relative">
        <summary className="flex h-10 cursor-pointer list-none items-center rounded-lg px-3 text-small font-medium text-ink-700 hover:bg-mist [&::-webkit-details-marker]:hidden">
          {enabledLangs.find((l) => l.code === lang)?.nativeName ?? lang.toUpperCase()} ▾
        </summary>
        <div className="absolute right-0 top-full z-50 mt-1 w-40 rounded-lg border border-ink-200 bg-white p-1 shadow-lg">
          {enabledLangs.map((l) => (
            <form key={l.code} action={setLang}>
              <input type="hidden" name="lang" value={l.code} />
              <button className={`w-full rounded-md px-3 py-1.5 text-left text-sm hover:bg-mist ${l.code === lang ? "font-semibold text-brand-700" : "text-ink-700"}`}>
                {l.nativeName}
              </button>
            </form>
          ))}
        </div>
      </details>
    );

  const headerLogo = mediaUrl(org.headerLogoKey || org.logoKey);
  const mobileLogo = mediaUrl(org.mobileLogoKey || org.headerLogoKey || org.logoKey);
  const logoSize = Math.max(20, Math.min(64, Number(org.logoHeight) || 36));
  const stickyClass = hdr.sticky !== false ? "sticky top-0" : "relative";
  const styleClass =
    hdr.style === "dark"
      ? "on-dark border-b border-white/10 bg-forest text-white"
      : hdr.style === "transparent"
        ? "border-b border-ink-200/50 bg-white/75 backdrop-blur-md"
        : "border-b border-ink-200 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85";

  return (
    <header className={`${stickyClass} z-40 ${styleClass}`}>
      <div className="container-page flex h-[72px] items-center gap-6">
        <Link href="/" className="shrink-0 rounded-lg" aria-label={`${org.name} home`}>
          <span className="hidden sm:inline-flex items-center gap-2">
            <Logo name={org.name} src={headerLogo} size={logoSize} wordmarkClassName="font-display text-[1.125rem] font-[620] tracking-normal [font-stretch:90%]" />
          </span>
          <span className="inline-flex sm:hidden items-center gap-2">
            <Logo name={org.shortName || org.name} src={mobileLogo} size={Math.min(logoSize, 32)} wordmarkClassName="font-display text-[1rem] font-[620]" />
          </span>
          {hdr.showTagline && org.tagline && <span className="hidden 2xl:block text-[11px] text-ink-500">{org.tagline}</span>}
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
              {hdr.secondaryCtaLabel && hdr.secondaryCtaHref && (
                <ButtonLink href={hdr.secondaryCtaHref} variant="outline" className="hidden 2xl:inline-flex">
                  {hdr.secondaryCtaLabel}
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
