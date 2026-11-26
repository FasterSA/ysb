import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, MapPin, Star } from "lucide-react";
import { mentorship, STAGE_LABEL } from "@ysb/core";
import { prisma } from "@ysb/db";
import { Alert, ButtonLink, StatusBadge } from "@ysb/ui";
import { ActionForm, FInput, FTextarea, Submit } from "@/components/form";
import { Availability } from "@/components/cards";
import { ChipGroup, ProfileBody, ProfileHero, ProfileMedia } from "@/components/profile";
import { Block, Panel } from "@/components/site";
import { requestMentorAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const m = await mentorship.getMentorBySlug((await params).slug);
  return m ? { title: `${m.user.profile?.fullName} — Mentor`, description: m.user.profile?.headline ?? m.title } : {};
}

const STEPS = [
  ["Send a request", "Say what you are working on, where you are stuck and what a good outcome looks like."],
  ["The mentor decides", "Mentors accept requests that match their expertise and the time they have."],
  ["Meet and follow up", "Sessions run through approved channels. Afterwards, you both leave feedback."],
];

export default async function MentorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = await mentorship.getMentorBySlug(slug);
  if (!m) notFound();
  const actor = await getActor();
  const p = m.user.profile!;
  const path = `/mentors/${slug}`;
  const open = actor ? await prisma.mentorshipRequest.findFirst({ where: { mentorId: m.id, menteeId: actor.id, status: { in: ["PENDING", "ACCEPTED"] } } }) : null;
  const ratings = m.requests.flatMap((r) => r.sessions).filter((s) => s.rating);
  const avg = ratings.length ? (ratings.reduce((a, s) => a + (s.rating ?? 0), 0) / ratings.length).toFixed(1) : null;
  const self = actor?.id === m.userId;
  const canRequest = !self && m.availability !== "closed";
  const first = p.fullName.replace(/^(Dr\.?|Md\.?)\s+/i, "").split(/\s+/)[0];

  return (
    <>
      <ProfileHero
        crumbs={[{ label: "Mentors", href: "/mentors" }, { label: p.fullName }]}
        media={<ProfileMedia name={p.fullName} src={mediaUrl(p.photoKey)} />}
        kicker="YSB Mentor"
        name={p.fullName}
        subtitle={`${m.title}${m.organisation ? `, ${m.organisation}` : ""}`}
        meta={[
          { icon: <Briefcase className="size-4 text-ink-400" aria-hidden />, label: `${m.yearsExperience} years of experience` },
          { icon: <MapPin className="size-4 text-ink-400" aria-hidden />, label: p.district?.name },
          { icon: <Star className="size-4 text-mustard-600" aria-hidden />, label: avg ? `${avg} out of 5 from ${ratings.length} session${ratings.length === 1 ? "" : "s"}` : null },
        ]}
        chips={<Availability value={m.availability} className="rounded-full bg-white px-3 py-1 text-small ring-1 ring-ink-200" />}
        actions={
          canRequest ? (
            <ButtonLink href="#request" size="lg">
              Request mentorship
            </ButtonLink>
          ) : undefined
        }
      />

      <ProfileBody
        main={
          <>
            {p.bio && (
              <Block title="About">
                <p className="max-w-[44rem] text-[1.1875rem] leading-[1.7] whitespace-pre-line text-ink-800">{p.bio}</p>
              </Block>
            )}
            <Block title="Where they can help">
              <div className="space-y-8">
                <ChipGroup title="Expertise" items={m.expertise} tone="brand" />
                <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
                  {(
                    [
                      ["Sectors", m.sectors.join(", ")],
                      ["Preferred venture stages", m.preferredStages.map((s) => STAGE_LABEL[s]).join(", ")],
                      ["Languages", p.languages.join(", ")],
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
              </div>
            </Block>
            <Block title="How mentoring works">
              <ol className="grid gap-6 sm:grid-cols-3">
                {STEPS.map(([t, d], i) => (
                  <li key={t} className="border-t-2 border-brand-600 pt-4">
                    <span className="numeral text-[1.75rem] leading-none text-brand-700">{String(i + 1).padStart(2, "0")}</span>
                    <p className="title-sm mt-3">{t}</p>
                    <p className="mt-1.5 text-small text-ink-600">{d}</p>
                  </li>
                ))}
              </ol>
            </Block>
          </>
        }
        aside={
          <div id="request" className="scroll-mt-28">
            <Panel title={`Request mentorship${self ? "" : ` from ${first}`}`} description="Mentors decide based on their availability. Contact details stay private until a request is accepted.">
              {self ? (
                <div className="space-y-3 text-small text-ink-600">
                  <p>This is your mentor profile.</p>
                  <ButtonLink href="/dashboard/mentorship" variant="outline" className="w-full">
                    Open your mentor workspace
                  </ButtonLink>
                </div>
              ) : m.availability === "closed" ? (
                <Alert tone="info">{first} is not accepting new requests right now. Browse other mentors with similar expertise.</Alert>
              ) : !actor ? (
                <div className="space-y-3">
                  <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} size="lg" className="w-full">
                    Log in to request
                  </ButtonLink>
                  <p className="text-center text-meta text-ink-500">
                    New to YSB?{" "}
                    <Link href="/register" className="font-medium text-brand-700 link-underline">
                      Create a free account
                    </Link>
                  </p>
                </div>
              ) : open ? (
                <div className="space-y-3 text-small">
                  <p className="flex flex-wrap items-center gap-2">
                    You have an open request with {first}. <StatusBadge status={open.status} />
                  </p>
                  <ButtonLink href="/dashboard/mentorship" variant="outline" className="w-full">
                    View in your dashboard
                  </ButtonLink>
                </div>
              ) : (
                <ActionForm action={requestMentorAction} className="space-y-4">
                  <input type="hidden" name="mentorId" value={m.id} />
                  <input type="hidden" name="path" value={path} />
                  <FInput name="topic" label="What would you like help with?" required placeholder="e.g. Pricing for my first product" />
                  <FTextarea name="message" label="Context" required rows={6} placeholder="Describe your venture, where you're stuck and what a good outcome looks like." />
                  <Submit size="lg" className="w-full">
                    Send request
                  </Submit>
                </ActionForm>
              )}
            </Panel>
            <p className="mt-4 px-1 text-meta text-ink-500">
              <Link href="/mentors" className="link-underline hover:text-ink-800">
                Browse all mentors
              </Link>
            </p>
          </div>
        }
      />
    </>
  );
}
