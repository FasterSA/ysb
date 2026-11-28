import Link from "next/link";
import { members } from "@ysb/core";
import { Card, EmptyState, PageTitle, fmtDateTime } from "@ysb/ui";
import { ActionButton } from "@/components/form";
import { markReadAction } from "@/app/actions/member";
import { requireActor } from "@/lib/session";

export default async function Notifications() {
  const actor = await requireActor();
  const list = await members.myNotifications(actor, 100);
  return (
    <>
      <PageTitle title="Notifications" actions={list.some((n) => !n.readAt) ? <ActionButton action={markReadAction}>Mark all as read</ActionButton> : undefined} />
      {list.length ? (
        <Card>
          <ul className="divide-y divide-ink-100">
            {list.map((n) => (
              <li key={n.id} className={`flex items-start justify-between gap-3 px-5 py-4 ${n.readAt ? "" : "bg-brand-50/40"}`}>
                <div className="text-sm">
                  <p className={n.readAt ? "" : "font-semibold"}>{n.title}</p>
                  <p className="mt-0.5 text-ink-700">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-500">
                    {fmtDateTime(n.createdAt)}
                    {n.emailedAt && " · also emailed"}
                  </p>
                  {n.href && (
                    <Link href={n.href} className="mt-1 inline-block text-xs font-medium text-brand-700">
                      Open
                    </Link>
                  )}
                </div>
                {!n.readAt && (
                  <ActionButton action={markReadAction} fields={{ id: n.id }} variant="ghost">
                    Mark read
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState title="No notifications" body="You're all caught up." />
      )}
    </>
  );
}
