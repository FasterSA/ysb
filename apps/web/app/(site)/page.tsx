import { settings } from "@ysb/core";
import { CmsPage, cmsMetadata } from "@/components/cms-page";
import { mediaUrl } from "@/lib/media";
import { JsonLd, absoluteUrl } from "@/lib/seo";

export const generateMetadata = () => cmsMetadata("home");

export default async function Home() {
  const s = await settings.getAllSettings();
  const sameAs = Object.values(s.social).filter((v) => /^https?:\/\//.test(v));
  const logo = mediaUrl(s.organisation.logoKey) ?? absoluteUrl("/icon.svg");
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "NGO", "@id": absoluteUrl("/#organization"), name: s.organisation.name, alternateName: s.organisation.shortName, description: s.organisation.description, url: absoluteUrl("/"), logo, ...(s.contact.email ? { email: s.contact.email } : {}), ...(sameAs.length ? { sameAs } : {}), areaServed: { "@type": "Country", name: "Bangladesh" } },
            { "@type": "WebSite", "@id": absoluteUrl("/#website"), name: s.organisation.name, url: absoluteUrl("/"), publisher: { "@id": absoluteUrl("/#organization") }, potentialAction: { "@type": "SearchAction", target: `${absoluteUrl("/search")}?q={search_term_string}`, "query-input": "required name=search_term_string" } },
          ],
        }}
      />
      <CmsPage slug="home" />
    </>
  );
}
