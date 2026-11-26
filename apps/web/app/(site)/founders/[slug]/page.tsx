import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, GraduationCap, Globe, Linkedin, MapPin, Users } from "lucide-react";
import { directory, STAGE_LABEL } from "@ysb/core";
import { ButtonLink, fmtNum } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { CollaborationForm, ConnectForm, ReportForm } from "@/components/member-forms";
import { Availability, StartupRow } from "@/components/cards";
import { ChipGroup, MembersOnly, ProfileBody, ProfileHero, ProfileMedia } from "@/components/profile";
import { Block, Chip, Facts, Panel } from "@/components/site";
import { followAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await directory.getPublicProfile(null, (await params).slug);
  return r && !r.restricted ? { title: r.profile.fullName, description: r.profile.headline ?? undefined } : { title: "Founder profile", robots: { index: false } };
}

export default async function FounderProfile({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const actor = await getActor();
  const r = await directory.getPublicProfile(actor, slug);
  if (!r) notFound();
  if (r.restricted) return <MembersOnly name={r.fullName} next={`/founders/${r.slug}`} />;

  const { profile: p, isSelf, relation } = r;
  const f = p.user.founder;
  const path = `/founders/${p.slug}`;
  const followers = p.user._count.followers;
  const ventures = p.user.businessesOwned;

  const actions = isSelf ? (
    <ButtonLink href="/dashboard/profile" variant="outline" size="lg">
      Edit profile
    </ButtonLink>
  ) : actor ? (
    <>
      <ActionButton action={followAction} variant={relation.following ? "outline" : "primary"} size="md" fields={{ userId: p.userId, on: relation.following ? "0" : "1", path }}>
        {relation.following ? "Following" : "Follow"}
      </ActionButton>
      {relation.connection === "ACCEPTED" ? (
        <Chip tone="brand" className="h-10 px-4 text-small">
          Connected
        </Chip>
      ) : relation.connection === "sent" ? (
        <Chip tone="mist" className="h-10 px-4 text-small">
          Request sent
        </Chip>
      ) : relation.connection === "received" ? (
        <ButtonLink href="/dashboard/network" variant="outline">
          Respond to request
        </ButtonLink>
      ) : (
        <ConnectForm userId={p.userId} path={path} />
      )}
      <CollaborationForm userId={p.userId} path={path} />
    </>
  ) : (
    <div className="flex flex-col items-start gap-2 lg:items-end">
      <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} size="lg">
        Log in to connect
      </ButtonLink>
      <p className="text-meta text-ink-500">Follow, connect or propose a collaboration.</p>
    </div>
  );

  return (
    <>
      <ProfileHero
        crumbs={[{ label: "Founders", href: "/founders" }, { label: p.fullName }]}
        media={<ProfileMedia name={p.fullName} src={mediaUrl(p.photoKey)} />}
        kicker={f ? f.founderType : "Member"}
        name={p.fullName}
        verified={p.verificationStatus === "VERIFIED"}
        subtitle={p.headline}
        meta={[
          { icon: <MapPin className="size-4 text-ink-400" aria-hidden />, label: p.district ? `${p.district.name}, ${p.district.division.name}` : null },
          { icon: <GraduationCap className="size-4 text-ink-400" aria-hidden />, label: p.institution ? <Link href={`/campus/${p.institution.slug}`} className="link-underline hover:text-ink-900">{p.institution.name}</Link> : null },
          { icon: <Users className="size-4 text-ink-400" aria-hidden />, label: `${fmtNum(followers)} follower${followers === 1 ? "" : "s"}` },
        ]}
        chips={
          f && (
            <>
              <Chip tone="line" className="bg-white">
                {STAGE_LABEL[f.ventureStage]}
              </Chip>
              {f.openToCofounder && <Chip tone="brand" className="bg-brand-100">Open to co-founders</Chip>}
            </>
          )
        }
        actions={actions}
      />

      <ProfileBody
        main={
          <>
            {p.bio && (
              <Block title="About">
                <p className="max-w-[44rem] text-[1.1875rem] leading-[1.7] whitespace-pre-line text-ink-800">{p.bio}</p>
              </Block>
            )}
            <Block title={ventures.length === 1 ? "Venture" : "Ventures"}>
              {ventures.length ? (
                <ul className="divide-y divide-ink-200 border-y border-ink-200">
                  {ventures.map((b) => (
                    <StartupRow key={b.id} b={{ ...b, district: null }} />
                  ))}
                </ul>
              ) : (
                <p className="text-body text-ink-500">No published ventures yet.</p>
              )}
            </Block>
            {f?.achievements && f.achievements.length > 0 && (
              <Block title="Achievements">
                <ul className="grid gap-3 sm:grid-cols-2">
                  {f.achievements.map((a) => (
                    <li key={a} className="flex items-start gap-3 rounded-[var(--radius-card)] bg-mist px-4 py-3.5 text-body text-ink-800">
                      <Award className="mt-1 size-4 shrink-0 text-mustard-600" aria-hidden />
                      {a}
                    </li>
                  ))}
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
                  { label: "Founder type", value: f?.founderType },
                  { label: "Venture stage", value: f ? STAGE_LABEL[f.ventureStage] : null },
                  { label: "Availability", value: f ? <Availability value={f.availability} context="founder" className="text-small font-medium text-ink-900" /> : null },
                  { label: "Education", value: p.education },
                  { label: "Following", value: fmtNum(p.user._count.following) },
                ]}
              />
            </Panel>
            {(p.skills.length > 0 || p.interests.length > 0 || p.languages.length > 0) && (
              <Panel>
                <div className="space-y-6">
                  <ChipGroup title="Skills & expertise" items={p.skills} tone="brand" />
                  <ChipGroup title="Entrepreneurial interests" items={p.interests} />
                  <ChipGroup title="Languages" items={p.languages} tone="mist" />
                </div>
              </Panel>
            )}
            {(p.website || p.linkedin) && (
              <Panel>
                <ul className="space-y-3 text-small">
                  {p.website && (
                    <li>
                      <a href={p.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-2 font-medium text-brand-700 hover:text-brand-900">
                        <Globe className="size-4" aria-hidden /> <span className="link-underline">{p.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>
                      </a>
                    </li>
                  )}
                  {p.linkedin && (
                    <li>
                      <a href={p.linkedin} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-2 font-medium text-brand-700 hover:text-brand-900">
                        <Linkedin className="size-4" aria-hidden /> <span className="link-underline">LinkedIn</span>
                      </a>
                    </li>
                  )}
                </ul>
              </Panel>
            )}
            <div className="flex items-start justify-between gap-4 px-1">
              <p className="text-meta text-ink-500">Email addresses and phone numbers are never shown publicly.</p>
              {actor && !isSelf && <ReportForm targetType="profile" targetId={p.userId} />}
            </div>
          </>
        }
      />
    </>
  );
}
