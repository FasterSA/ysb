import Link from "next/link";
import { network } from "@ysb/core";
import { Badge, Card, CardHeader, EmptyState, PageTitle, StatusBadge, Tabs, fmtDate } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { FilterBar } from "@/components/filters";
import { respondCollabAction, respondConnectionAction, respondIntroAction, withdrawConnectionAction } from "@/app/actions/member";
import { getGeo } from "@/lib/geo";
import { requireActor } from "@/lib/session";

type P = { profile: { fullName: string; slug: string; headline: string | null } | null } | null;
const Person = ({ u }: { u: P }) => (u?.profile ? <Link href={`/founders/${u.profile.slug}`} className="font-medium hover:text-brand-800">{u.profile.fullName}</Link> : <span>Member</span>);

export default async function Network({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; district?: string }> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const tab = sp.tab ?? "requests";
  const n = await network.networkOverview(actor);
  const geo = await getGeo();
  const co = tab === "cofounders" ? await network.cofounderSearch(actor, { skill: sp.q, district: sp.district }) : [];
  return (
    <>
      <PageTitle title="My network" description={`${n.connections.length} connections · ${n.followers} followers · following ${n.following.length}`} />
      <Tabs
        current={tab}
        tabs={[
          { key: "requests", label: "Requests", href: "?tab=requests", count: n.incoming.length + n.collabIn.filter((c) => c.status === "PENDING").length + n.intros.filter((i) => i.status === "PENDING").length },
          { key: "connections", label: "Connections", href: "?tab=connections", count: n.connections.length },
          { key: "sent", label: "Sent", href: "?tab=sent" },
          { key: "following", label: "Following", href: "?tab=following" },
          { key: "cofounders", label: "Co-founder search", href: "?tab=cofounders" },
        ]}
      />
      {tab === "requests" && (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Connection requests" />
            {n.incoming.length ? (
              <ul className="divide-y divide-ink-100">
                {n.incoming.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
                    <div>
                      <Person u={c.requester} />
                      <p className="text-ink-500">{c.requester.profile?.headline}</p>
                      {c.message && <p className="mt-1 text-ink-700">“{c.message}”</p>}
                    </div>
                    <div className="flex gap-2">
                      <ActionButton action={respondConnectionAction} fields={{ id: c.id, accept: "1" }} variant="primary">Accept</ActionButton>
                      <ActionButton action={respondConnectionAction} fields={{ id: c.id, accept: "0" }}>Decline</ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No pending requests. You're all caught up.</p>
            )}
          </Card>
          <Card>
            <CardHeader title="Collaboration requests" />
            {n.collabIn.length ? (
              <ul className="divide-y divide-ink-100">
                {n.collabIn.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
                    <div className="max-w-xl">
                      <Person u={c.sender} /> <Badge tone="outline">{c.type}</Badge>
                      <p className="mt-1 text-ink-700">{c.message}</p>
                    </div>
                    {c.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <ActionButton action={respondCollabAction} fields={{ id: c.id, accept: "1" }} variant="primary">Accept</ActionButton>
                        <ActionButton action={respondCollabAction} fields={{ id: c.id, accept: "0" }}>Decline</ActionButton>
                      </div>
                    ) : (
                      <StatusBadge status={c.status} />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No collaboration requests.</p>
            )}
          </Card>
          <Card>
            <CardHeader title="Investor introductions" description="You decide. Your email is shared only if you accept." />
            {n.intros.length ? (
              <ul className="divide-y divide-ink-100">
                {n.intros.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                    <span>
                      <span className="font-medium">{i.investor.user.profile?.fullName}</span> ({i.investor.investorType}
                      {i.investor.firmName ? `, ${i.investor.firmName}` : ""}) → {i.business.name}
                    </span>
                    {i.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <ActionButton action={respondIntroAction} fields={{ id: i.id, accept: "1" }} variant="primary">Accept</ActionButton>
                        <ActionButton action={respondIntroAction} fields={{ id: i.id, accept: "0" }}>Decline</ActionButton>
                      </div>
                    ) : (
                      <StatusBadge status={i.status} />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-500">No introductions yet.</p>
            )}
          </Card>
        </div>
      )}
      {tab === "connections" &&
        (n.connections.length ? (
          <Card>
            <ul className="divide-y divide-ink-100">
              {n.connections.map((c) => (
                <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <Person u={c.user} />
                  <ActionButton action={withdrawConnectionAction} fields={{ id: c.id }} variant="ghost" confirm="Remove this connection? They won't be notified." confirmLabel="Remove">Remove</ActionButton>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState title="No connections yet" body="Find founders in the directory and send a request with context." />
        ))}
      {tab === "sent" && (
        <Card>
          <ul className="divide-y divide-ink-100">
            {n.outgoing.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>
                  <Person u={c.addressee} /> · sent {fmtDate(c.createdAt)}
                </span>
                <ActionButton action={withdrawConnectionAction} fields={{ id: c.id }} variant="ghost">Withdraw</ActionButton>
              </li>
            ))}
            {n.collabOut.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>
                  {c.type} → <Person u={c.recipient} />
                </span>
                <StatusBadge status={c.status} />
              </li>
            ))}
            {!n.outgoing.length && !n.collabOut.length && <li className="px-5 py-6 text-sm text-ink-500">Nothing sent.</li>}
          </ul>
        </Card>
      )}
      {tab === "following" && (
        <Card>
          <ul className="divide-y divide-ink-100">
            {n.following.map((f) => (
              <li key={f.targetId} className="px-5 py-3 text-sm">
                <Person u={f.target} />
              </li>
            ))}
            {!n.following.length && <li className="px-5 py-6 text-sm text-ink-500">You're not following anyone yet.</li>}
          </ul>
        </Card>
      )}
      {tab === "cofounders" && (
        <>
          <FilterBar action="/dashboard/network" hidden={{ tab: "cofounders" }} values={sp} qPlaceholder="Skill (exact, e.g. Fundraising)" q={sp.q} filters={[{ name: "district", label: "District", options: geo.districts.map((d) => ({ value: d.id, label: d.name })) }]} />
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {co.map((p) => (
              <Card key={p.userId} className="p-4">
                <Link href={`/founders/${p.slug}`} className="font-medium hover:text-brand-800">{p.fullName}</Link>
                <p className="text-sm text-ink-500">{p.headline} {p.district ? `· ${p.district.name}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-1">{p.skills.slice(0, 5).map((s) => <Badge key={s} tone="outline">{s}</Badge>)}</div>
              </Card>
            ))}
          </div>
          {!co.length && <EmptyState className="mt-4" title="No members open to co-founding match" />}
        </>
      )}
    </>
  );
}
