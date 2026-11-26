import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, MapPin, ShieldCheck } from "lucide-react";
import { prisma } from "@ysb/db";
import { directory } from "@ysb/core";
import { ButtonLink, StatusBadge, fmtNum } from "@ysb/ui";
import { ActionForm, FTextarea, Submit } from "@/components/form";
import { DateStamp } from "@/components/cards";
import { ProfileBody, ProfileHero, ProfileMedia } from "@/components/profile";
import { Block, Chip, Facts, Monogram, Panel } from "@/components/site";
import { joinClubAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const i = await directory.getInstitution((await params).slug);
  return i ? { title: i.name, description: `${i.name}, ${i.district.name}: entrepreneurship club and Startup Markets on the YSB Campus Network.` } : {};
}

const typeLabel = (t: string) => t[0] + t.slice(1).toLowerCase().replace(/_/g, " ");
const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const MARKET_STATUS: Record<string, string> = { planned: "Planned", open: "Stall applications open", closed: "Applications closed", completed: "Completed" };

const START_STEPS = [
  ["Apply", "A student lead and a faculty advisor submit the campus application."],
  ["Institutional approval", "The institution confirms the club. School clubs also name a safeguarding lead."],
  ["Launch", "YSB verifies the club, which then runs events, members and Startup Markets from its dashboard."],
];

export default async function Institution({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = await directory.getInstitution(slug);
  if (!i) notFound();
  const actor = await getActor();
  const path = `/campus/${slug}`;
  const club = i.clubs.find((c) => c.status === "ACTIVE");
  const pending = i.applications.length > 0;
  const membership = actor && club ? await prisma.clubMember.findUnique({ where: { clubId_userId: { clubId: club.id, userId: actor.id } } }) : null;
  const stats = club ? ([["Approved members", club._count.members], ["Committee members", club.executives.length], ["Startup Markets", club.markets.length]] as [string, number][]).filter(([, n]) => n > 0) : [];
  const isMember = membership && membership.status !== "REJECTED" && membership.status !== "WITHDRAWN";

  return (
    <>
      <ProfileHero
        crumbs={[{ label: "Campus Network", href: "/campus" }, { label: i.name }]}
        media={<ProfileMedia name={i.name} shape="logo" />}
        kicker={typeLabel(i.type)}
        name={i.name}
        subtitle={club ? `Home of the ${club.name}.` : pending ? "A club application for this campus is under review." : "No YSB entrepreneurship club here yet."}
        meta={[
          { icon: <MapPin className="size-4 text-ink-400" aria-hidden />, label: `${i.district.name}, ${i.district.division.name}` },
          {
            icon: <Globe className="size-4 text-ink-400" aria-hidden />,
            label: i.website ? (
              <a href={i.website} target="_blank" rel="noopener noreferrer nofollow" className="link-underline hover:text-ink-900">
                {host(i.website)}
              </a>
            ) : null,
          },
        ]}
        chips={
          <>
            {i.verified && (
              <Chip tone="brand" className="bg-brand-100">
                <ShieldCheck className="size-3.5" aria-hidden /> Verified institution
              </Chip>
            )}
            {club ? (
              <Chip tone="line" className="bg-white">
                <span className="size-2 rounded-full bg-brand-500" aria-hidden /> Active club
              </Chip>
            ) : pending ? (
              <Chip tone="mustard">Application under review</Chip>
            ) : (
              <Chip tone="line" className="bg-white">
                No club yet
              </Chip>
            )}
          </>
        }
        actions={
          club && !isMember ? (
            <ButtonLink href="#join" size="lg">
              Join the club
            </ButtonLink>
          ) : !club && !pending ? (
            <ButtonLink href="/campus/apply" size="lg">
              Start a club here
            </ButtonLink>
          ) : undefined
        }
      />

      <ProfileBody
        main={
          club ? (
            <>
              <Block title={club.name}>
                {club.description && <p className="max-w-[44rem] text-[1.1875rem] leading-[1.7] text-ink-800">{club.description}</p>}
                {stats.length > 0 && (
                  <dl className="mt-8 grid grid-cols-2 gap-6 border-y border-ink-200 py-6 sm:grid-cols-3">
                    {stats.map(([label, n]) => (
                      <div key={label} className="flex flex-col-reverse">
                        <dt className="mt-1 text-small text-ink-600">{label}</dt>
                        <dd className="numeral text-[2rem] leading-none">{fmtNum(n)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </Block>
              <Block title="Executive committee">
                {club.executives.length ? (
                  <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    {club.executives.map((e) => {
                      const prof = e.member.user.profile;
                      const name = prof?.isMinor ? "Committee member" : prof?.fullName ?? "Committee member";
                      return (
                        <li key={e.id} className="flex items-center gap-4">
                          <Monogram name={prof?.isMinor ? "•" : name} className="size-12 shrink-0" rounded="rounded-full" textClass="text-base" />
                          <div className="min-w-0">
                            {prof && !prof.isMinor ? (
                              <Link href={`/founders/${prof.slug}`} className="title-sm hover:text-brand-800">
                                {name}
                              </Link>
                            ) : (
                              <p className="title-sm">{name}</p>
                            )}
                            <p className="mt-0.5 text-small text-ink-600">{e.position}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-body text-ink-500">The committee will be announced by the club.</p>
                )}
                {club.facultyAdvisorName && (
                  <p className="mt-6 text-small text-ink-600">
                    Faculty advisor: <span className="font-medium text-ink-900">{club.facultyAdvisorName}</span>
                  </p>
                )}
              </Block>
              <Block title="Startup Markets">
                {club.markets.length ? (
                  <ul className="divide-y divide-ink-200 border-y border-ink-200">
                    {club.markets.map((m) => (
                      <li key={m.id} className="flex items-center gap-5 py-4">
                        <DateStamp d={m.date} />
                        <div className="min-w-0 flex-1">
                          <p className="title-sm">{m.title}</p>
                          <p className="mt-0.5 text-small text-ink-600">{m.venue}</p>
                        </div>
                        <div className="hidden shrink-0 flex-col items-end gap-1 text-meta text-ink-500 sm:flex">
                          <span>{MARKET_STATUS[m.status] ?? m.status}</span>
                          <span>
                            {m._count.stalls} approved stall{m._count.stalls === 1 ? "" : "s"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-ink-500">This club has not run a Startup Market yet.</p>
                )}
              </Block>
            </>
          ) : (
            <Block title={pending ? "A club is on its way" : "Bring YSB to this campus"}>
              <p className="max-w-[40rem] text-body text-ink-700">
                {pending ? "YSB is reviewing a club application for this institution. Once it is approved, students here can join and take part in Startup Markets and national programmes." : "Any student, with a faculty advisor, can start a YSB entrepreneurship club. Clubs run their own members, events and Startup Markets, with support from YSB."}
              </p>
              <ol className="mt-8 grid gap-6 sm:grid-cols-3">
                {START_STEPS.map(([t, d], n) => (
                  <li key={t} className="border-t-2 border-brand-600 pt-4">
                    <span className="numeral text-[1.75rem] leading-none text-brand-700">{String(n + 1).padStart(2, "0")}</span>
                    <p className="title-sm mt-3">{t}</p>
                    <p className="mt-1.5 text-small text-ink-600">{d}</p>
                  </li>
                ))}
              </ol>
              {!pending && (
                <ButtonLink href="/campus/apply" size="lg" className="mt-8">
                  Start the application
                </ButtonLink>
              )}
            </Block>
          )
        }
        aside={
          <>
            {club && (
              <div id="join" className="scroll-mt-28">
                <Panel title={`Join ${club.name}`} description="The club's executive committee approves new members.">
                  {!actor ? (
                    <div className="space-y-3">
                      <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} size="lg" className="w-full">
                        Log in to join
                      </ButtonLink>
                      <p className="text-center text-meta text-ink-500">
                        New to YSB?{" "}
                        <Link href="/register" className="font-medium text-brand-700 link-underline">
                          Create a free account
                        </Link>
                      </p>
                    </div>
                  ) : isMember ? (
                    <p className="flex items-center gap-2 text-small">
                      Your membership: <StatusBadge status={membership!.status} />
                    </p>
                  ) : (
                    <ActionForm action={joinClubAction} className="space-y-4">
                      <input type="hidden" name="id" value={club.id} />
                      <input type="hidden" name="path" value={path} />
                      <FTextarea name="note" label="Note to the committee (optional)" rows={3} placeholder="Your department and year, and what you'd like to build." />
                      <Submit size="lg" className="w-full">
                        Request to join
                      </Submit>
                    </ActionForm>
                  )}
                </Panel>
              </div>
            )}
            <Panel title="Institution">
              <Facts
                items={[
                  { label: "Type", value: typeLabel(i.type) },
                  { label: "District", value: i.district.name },
                  { label: "Division", value: i.district.division.name },
                  { label: "Verified by YSB", value: i.verified ? "Yes" : "Not yet" },
                ]}
              />
            </Panel>
            <div className="rounded-[var(--radius-panel)] bg-mist p-6">
              <p className="flex items-center gap-2 text-small font-semibold">
                <ShieldCheck className="size-4 text-brand-700" aria-hidden /> Safe by default
              </p>
              <p className="mt-2 text-small text-ink-600">Members under 18 are never listed publicly, and contact details stay private.</p>
            </div>
          </>
        }
      />
    </>
  );
}
