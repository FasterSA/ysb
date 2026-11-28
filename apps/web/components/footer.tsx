import Link from "next/link";
import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Twitter, Youtube } from "lucide-react";
import { content, settings } from "@ysb/core";
import { LogoMark } from "@ysb/ui";
import { mediaUrl } from "@/lib/media";

const SOCIAL: Record<string, [string, typeof Facebook]> = {
  facebook: ["Facebook", Facebook],
  linkedin: ["LinkedIn", Linkedin],
  youtube: ["YouTube", Youtube],
  instagram: ["Instagram", Instagram],
  x: ["X (Twitter)", Twitter],
};

export async function Footer() {
  const [explore, org, policies, s] = await Promise.all([content.getMenu("footer-explore"), content.getMenu("footer-organisation"), content.getMenu("footer-policies"), settings.getAllSettings()]);
  const socials = s.footer.showSocial ? Object.entries(s.social).filter(([, v]) => v) : [];
  const logo = mediaUrl(s.organisation.logoKey);
  const col = (title: string, items: { id: string; href: string; label: string }[]) =>
    items.length > 0 && (
      <nav aria-label={title}>
        <p className="text-small font-semibold text-white">{title}</p>
        <ul className="mt-4 space-y-2.5 text-small">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={i.href} className="text-white/65 transition-colors hover:text-white">
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  return (
    <footer className="on-dark mt-auto bg-forest text-white/70">
      <div className="container-page grid grid-cols-1 gap-12 pt-16 pb-12 lg:grid-cols-12 lg:gap-10 lg:pt-20">
        <div className="lg:col-span-4">
          <Link href="/" className="inline-flex items-center gap-3" aria-label={`${s.organisation.name} home`}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-10 rounded-lg bg-white object-contain p-1" />
            ) : (
              <LogoMark size={40} inverted />
            )}
            <span className="font-display text-[1.25rem] font-[620] text-white [font-stretch:90%]">{s.organisation.name}</span>
          </Link>
          <p className="statement mt-6 max-w-xs text-white">{s.organisation.tagline}</p>
          <p className="mt-4 max-w-sm text-small leading-relaxed">{s.organisation.description}</p>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {socials.map(([k, v]) => {
                const [name, Icon] = SOCIAL[k] ?? [k, Mail];
                return (
                  <li key={k}>
                    <a href={v} target="_blank" rel="noopener noreferrer" aria-label={name} className="flex size-10 items-center justify-center rounded-full border border-white/15 text-white/80 transition-colors hover:border-white/40 hover:text-white">
                      <Icon className="size-[18px]" aria-hidden />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:col-span-8 lg:grid-cols-4">
          {col("Explore", explore)}
          {col("Organisation", org)}
          {col("Policies", policies)}
          <div>
            <p className="text-small font-semibold text-white">Contact</p>
            <address className="mt-4 space-y-3 text-small not-italic">
              {s.contact.email && (
                <a href={`mailto:${s.contact.email}`} className="flex items-start gap-2.5 break-all text-white/65 hover:text-white">
                  <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {s.contact.email}
                </a>
              )}
              {s.contact.phone && (
                <a href={`tel:${s.contact.phone.replace(/[^\d+]/g, "")}`} className="flex items-start gap-2.5 text-white/65 hover:text-white">
                  <Phone className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {s.contact.phone}
                </a>
              )}
              {s.contact.address && (
                <p className="flex items-start gap-2.5 text-white/65">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {s.contact.address}
                </p>
              )}
              <Link href="/contact" className="inline-block pt-1 font-medium text-white link-underline">
                Send us a message
              </Link>
            </address>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-meta text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>{(s.footer.copyright || `© {year} ${s.organisation.name}`).replace("{year}", String(new Date().getFullYear()))}</p>
          {s.footer.note && <p>{s.footer.note}</p>}
        </div>
      </div>
    </footer>
  );
}
