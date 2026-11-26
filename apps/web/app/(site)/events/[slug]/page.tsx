import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Building2, CalendarDays, Clock, MapPin, Users, Wifi } from "lucide-react";
import { events, EVENT_TYPE_LABEL } from "@ysb/core";
import { Alert, ButtonLink, Markdown, Progress, StatusBadge, fmtDate } from "@ysb/ui";
import { ActionButton, ActionForm, FInput, Submit } from "@/components/form";
import { DateStamp } from "@/components/cards";
import { Breadcrumbs, Chip, Facts, Panel } from "@/components/site";
import { cancelEventAction, registerEventAction, saveItemAction } from "@/app/actions/member";
import { getActor } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await events.getEvent((await params).slug, null);
  return r ? { title: r.event.title, description: r.event.summary } : {};
}

const tz = "Asia/Dhaka";
const fmtWhen = (d: Date) => d.toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz });
const fmtTime = (d: Date) => d.toLocaleString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: tz });

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const actor = await getActor();
  const r = await events.getEvent(slug, actor);
  if (!r) notFound();
  const e = r.event;
  const path = `/events/${slug}`;
  const ended = (e.endsAt ?? e.startsAt) < new Date();
  const closed = !!e.registrationDeadline && e.registrationDeadline < new Date();
  const mode = e.mode === "IN_PERSON" ? "In person" : e.mode === "ONLINE" ? "Online" : "Hybrid";
  const where = e.mode === "ONLINE" ? "Online" : `${e.venue}${e.district ? `, ${e.district.name}` : ""}`;
  const jsonLd = { "@context": "https://schema.org", "@type": "Event", name: e.title, startDate: e.startsAt.toISOString(), eventAttendanceMode: `https://schema.org/${e.mode === "ONLINE" ? "Online" : e.mode === "HYBRID" ? "Mixed" : "Offline"}EventAttendanceMode`, location: { "@type": "Place", name: e.venue }, organizer: { "@type": "Organization", name: e.organizer } };
  return (
    <div className="pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="on-dark bg-forest text-white">
        <div className="container-page pt-8 pb-12 lg:pt-10 lg:pb-16">
          <Breadcrumbs dark items={[{ label: "Home", href: "/" }, { label: "Events", href: "/events" }, { label: e.title }]} />
          <div className="flex gap-6 sm:gap-10">
            <div className="hidden border-r border-white/15 pr-6 sm:block sm:pr-10">
              <DateStamp d={e.startsAt} size="lg" dark />
            </div>
            <div className="min-w-0">
              <p className="flex flex-wrap gap-2">
                <Chip tone="dark">{EVENT_TYPE_LABEL[e.type]}</Chip>
                <Chip tone="dark">{mode}</Chip>
                {ended && <Chip tone="dark">Ended</Chip>}
              </p>
              <h1 className="display-page mt-5 max-w-[22ch]">{e.title}</h1>
              <p className="mt-4 max-w-[42rem] text-lead text-white/75">{e.summary}</p>
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-small text-white/80">
                <li className="inline-flex items-center gap-2">
                  <CalendarDays className="size-4 text-brand-200" aria-hidden />
                  {fmtWhen(e.startsAt)}
                </li>
                <li className="inline-flex items-center gap-2">
                  <Clock className="size-4 text-brand-200" aria-hidden />
                  {fmtTime(e.startsAt)}
                  {e.endsAt ? ` to ${fmtTime(e.endsAt)}` : ""}
                </li>
                <li className="inline-flex items-center gap-2">
                  {e.mode === "ONLINE" ? <Wifi className="size-4 text-brand-200" aria-hidden /> : <MapPin className="size-4 text-brand-200" aria-hidden />}
                  {where}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-10 pt-12 lg:grid-cols-12 lg:gap-12">
        <article className="lg:col-span-8">
          <h2 className="title mb-2">About this event</h2>
          <Markdown source={e.description} className="prose-ysb max-w-[44rem] text-body" />
        </article>

        <aside className="space-y-5 lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-28">
            <Panel title="Registration">
              <div className="space-y-5">
                {!e.externalUrl && (
                  <div>
                    <div className="mb-2 flex items-baseline justify-between gap-3 text-small">
                      <span className="inline-flex items-center gap-1.5 text-ink-600">
                        <Users className="size-4" aria-hidden /> {r.confirmed} of {e.capacity} registered
                      </span>
                      <span className="font-semibold">{r.seatsLeft > 0 ? `${r.seatsLeft} seats left` : "Full"}</span>
                    </div>
                    <Progress value={(r.confirmed / e.capacity) * 100} />
                    {r.waitlisted > 0 && <p className="mt-2 text-meta text-ink-500">{r.waitlisted} on the waitlist</p>}
                  </div>
                )}
                {e.registrationDeadline && !ended && <p className="text-small text-ink-600">{closed ? "Registration closed on" : "Registration closes"} {fmtDate(e.registrationDeadline)}</p>}
                {ended ? (
                  <Alert tone="info">This event has ended.{r.mine?.attendance ? " Your attendance was recorded." : ""}</Alert>
                ) : e.externalUrl ? (
                  <a href={e.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-brand-600 text-[15px] font-medium text-white hover:bg-brand-700">
                    Register on the organiser&apos;s site
                  </a>
                ) : r.mine && r.mine.status !== "CANCELLED" ? (
                  <div className="space-y-3">
                    <p className="text-small">
                      Your registration: <StatusBadge status={r.mine.status} />
                      {r.mine.status === "WAITLISTED" && ` (#${r.mine.waitlistPosition})`}
                    </p>
                    {r.mine.status === "CONFIRMED" && (
                      <ButtonLink href="/dashboard/events" variant="outline" className="w-full">
                        View QR ticket
                      </ButtonLink>
                    )}
                    <ActionButton action={cancelEventAction} fields={{ id: e.id, path }} variant="ghost" confirm="Cancel your registration?" confirmLabel="Cancel registration">
                      Cancel registration
                    </ActionButton>
                  </div>
                ) : closed ? (
                  <Alert tone="info">Registration closed on the deadline.</Alert>
                ) : !actor ? (
                  <div className="space-y-2">
                    <ButtonLink href={`/login?next=${path}`} size="lg" className="w-full">
                      Log in to register
                    </ButtonLink>
                    <p className="text-center text-meta text-ink-500">
                      New to YSB?{" "}
                      <Link href="/register" className="font-medium text-brand-700 link-underline">
                        Create a free account
                      </Link>
                    </p>
                  </div>
                ) : (
                  <ActionForm action={registerEventAction} className="space-y-3">
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="path" value={path} />
                    {(e.type === "PITCH" || e.type === "COMPETITION") && <FInput name="teamName" label="Team / venture name" />}
                    <Submit className="w-full" size="lg">
                      {r.seatsLeft > 0 ? "Register" : e.waitlistEnabled ? "Join the waitlist" : "Full"}
                    </Submit>
                    {e.mode !== "ONLINE" && actor.isMinor && <p className="text-meta text-ink-500">Members under 18 need guardian consent for in-person events.</p>}
                  </ActionForm>
                )}
                {actor && (
                  <ActionButton action={saveItemAction} fields={{ type: "EVENT", itemId: e.id, path }} variant="ghost">
                    Save for later
                  </ActionButton>
                )}
              </div>
            </Panel>
            <Panel>
              <Facts
                items={[
                  { label: "Format", value: mode, icon: e.mode === "ONLINE" ? <Wifi className="size-4" aria-hidden /> : <MapPin className="size-4" aria-hidden /> },
                  { label: "Organiser", value: e.organizer, icon: <Building2 className="size-4" aria-hidden /> },
                  { label: "Certificate", value: e.certificateEnabled ? "Participation certificate" : null, icon: <Award className="size-4" aria-hidden /> },
                ]}
              />
            </Panel>
          </div>
        </aside>
      </div>
    </div>
  );
}
