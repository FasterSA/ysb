import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Bookmark, BookmarkCheck, CalendarDays, Globe, MapPin, ShieldCheck } from "lucide-react";
import { directory, STAGE_LABEL } from "@ysb/core";
import { Alert, ButtonLink, StatusBadge } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { ReportForm } from "@/components/member-forms";
import { ChipGroup, ProfileBody, ProfileHero, ProfileMedia } from "@/components/profile";
import { Block, Chip, Facts, Panel, Portrait } from "@/components/site";
import { saveItemAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";
import { prisma } from "@ysb/db";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await directory.getPublicBusiness((await params).slug, null);
  return r ? { title: r.business.name, description: r.business.tagline ?? r.business.description.slice(0, 160) } : {};
}

const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const RECOGNITION: Record<string, string> = { WINNER: "Winner", FINALIST: "Finalist", SHORTLISTED: "Shortlisted" };

export default async function StartupProfile({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const actor = await getActor();
  const r = await directory.getPublicBusiness(slug, actor);
  if (!r) notFound();
  const b = r.business;
  const path = `/startups/${b.slug}`;
  const saved = actor ? !!(await prisma.savedItem.findUnique({ where: { userId_itemType_itemId: { userId: actor.id, itemType: "BUSINESS", itemId: b.id } } })) : false;
  const social = Object.entries((b.socialLinks ?? {}) as Record<string, string | null>).filter(([, v]) => !!v) as [string, string][];
  const verified = b.verificationStatus === "VERIFIED";
  const place = b.district ? `${b.upazila ? `${b.upazila}, ` : ""}${b.district.name}, ${b.district.division.name}` : null;
  const hasMarket = b.products.length > 0 || b.businessModel || b.targetMarket || b.traction;

  return (
    <>
      <ProfileHero
        crumbs={[{ label: "Startups", href: "/startups" }, { label: b.name }]}
        cover={mediaUrl(b.coverKey)}
        media={<ProfileMedia name={b.name} src={mediaUrl(b.logoKey)} shape="logo" ring={!!b.coverKey} />}
        kicker={b.category.name}
        name={b.name}
        verified={verified}
        subtitle={b.tagline}
        meta={[
          { icon: <MapPin className="size-4 text-ink-400" aria-hidden />, label: place },
          { icon: <CalendarDays className="size-4 text-ink-400" aria-hidden />, label: b.foundedYear ? `Founded ${b.foundedYear}` : null },
          {
            icon: <Globe className="size-4 text-ink-400" aria-hidden />,
            label: b.website ? (
              <a href={b.website} target="_blank" rel="noopener noreferrer nofollow" className="link-underline hover:text-ink-900">
                {host(b.website)}
              </a>
            ) : null,
          },
        ]}
        chips={
          <>
            <Chip tone="line" className="bg-white">
              {STAGE_LABEL[b.stage]}
            </Chip>
            {!verified && <StatusBadge status={b.verificationStatus} className="rounded-full px-2.5 text-meta" />}
          </>
        }
        actions={
          actor ? (
            <ActionButton action={saveItemAction} fields={{ type: "BUSINESS", itemId: b.id, path }} variant={saved ? "outline" : "primary"} size="md">
              {saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
              {saved ? "Saved" : "Save venture"}
            </ActionButton>
          ) : (
            <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} variant="outline" size="lg">
              <Bookmark className="size-4" aria-hidden /> Log in to save
            </ButtonLink>
          )
        }
      />

      <ProfileBody
        main={
          <>
            {r.isOwner && (
              <Alert tone="info">
                You own this listing.{" "}
                <Link className="font-medium underline" href={`/dashboard/businesses/${b.id}`}>
                  Manage it in your dashboard
                </Link>
                .
              </Alert>
            )}
            <Block title="About">
              <p className="max-w-[44rem] text-[1.1875rem] leading-[1.7] whitespace-pre-line text-ink-800">{b.description}</p>
            </Block>
            {hasMarket && (
              <Block title="Product and market">
                {b.products.length > 0 && (
                  <div className="mb-8">
                    <ChipGroup title="Products & services" items={b.products} tone="brand" />
                  </div>
                )}
                <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
                  {(
                    [
                      ["Business model", b.businessModel],
                      ["Target market", b.targetMarket],
                      ["Traction", b.traction],
                      ["Industry", b.industry],
                    ] as const
                  )
                    .filter(([, v]) => !!v)
                    .map(([k, v]) => (
                      <div key={k} className="border-t border-ink-200 pt-4">
                        <dt className="text-meta font-semibold tracking-wide text-ink-500 uppercase">{k}</dt>
                        <dd className="mt-2 text-body text-ink-800">{v}</dd>
                      </div>
                    ))}
                </dl>
              </Block>
            )}
            {b.team.length > 0 && (
              <Block title="Team">
                <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  {b.team.map((t) => {
                    const prof = t.user?.profile;
                    const linkable = prof && !prof.isMinor && prof.visibility !== "PRIVATE";
                    return (
                      <li key={t.id} className="group relative flex items-center gap-4">
                        <Portrait name={t.name} className="size-14 shrink-0" rounded="rounded-full" textClass="text-lg" />
                        <div className="min-w-0">
                          {linkable ? (
                            <Link href={`/founders/${prof!.slug}`} className="title-sm after:absolute after:inset-0 group-hover:text-brand-800">
                              {t.name}
                            </Link>
                          ) : (
                            <p className="title-sm">{t.name}</p>
                          )}
                          <p className="mt-0.5 text-small text-ink-600">{t.role}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Block>
            )}
          </>
        }
        aside={
          <>
            <Panel title="At a glance">
              <Facts
                items={[
                  { label: "Stage", value: STAGE_LABEL[b.stage] },
                  { label: "Sector", value: b.category.name },
                  { label: "Founded", value: b.foundedYear },
                  { label: "District", value: b.district?.name },
                  { label: "Team", value: b.team.length ? `${b.team.length} ${b.team.length === 1 ? "person" : "people"}` : null },
                ]}
              />
            </Panel>
            {(b.nominations.length > 0 || b.achievements.length > 0) && (
              <Panel title="Recognition">
                <ul className="space-y-3">
                  {b.nominations.map((n) => (
                    <li key={n.id} className="flex items-start gap-3 text-small">
                      <Award className="mt-0.5 size-4 shrink-0 text-mustard-600" aria-hidden />
                      <span>
                        <span className="font-semibold">{RECOGNITION[n.status] ?? n.status}</span>, {n.category.name} {n.category.programme.year}
                      </span>
                    </li>
                  ))}
                  {b.achievements.map((a) => (
                    <li key={a} className="flex items-start gap-3 text-small text-ink-800">
                      <Award className="mt-0.5 size-4 shrink-0 text-mustard-600" aria-hidden />
                      {a}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {social.length > 0 && (
              <Panel title="Elsewhere">
                <ul className="flex flex-wrap gap-2">
                  {social.map(([k, v]) => (
                    <li key={k}>
                      <a href={v} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-9 items-center rounded-full border border-ink-200 px-3.5 text-small font-medium capitalize text-ink-800 transition-colors hover:border-brand-300 hover:text-brand-800">
                        {k}
                      </a>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            <div className="rounded-[var(--radius-panel)] bg-mist p-6">
              <p className="flex items-center gap-2 text-small font-semibold text-ink-900">
                <ShieldCheck className="size-4 text-brand-700" aria-hidden /> {verified ? "What the badge means" : "Not yet verified"}
              </p>
              <p className="mt-2 text-small text-ink-600">
                {verified ? "An authorised YSB administrator reviewed this business's documents. It does not certify financial performance or legal standing." : "This listing is published but its documents have not been reviewed yet. Verified listings carry a green badge."}{" "}
                <Link href="/trust" className="font-medium text-brand-700 link-underline">
                  How verification works
                </Link>
              </p>
            </div>
            {actor && !r.isOwner && (
              <div className="flex justify-end">
                <ReportForm targetType="business" targetId={b.id} />
              </div>
            )}
          </>
        }
      />
    </>
  );
}
