import { Card, PageTitle } from "@ysb/ui";
import { EventForm } from "@/components/event-form";
import { districtOpts, eventTypes } from "@/lib/refs";
import { requireAdmin } from "@/lib/session";
export default async function NewEvent() {
  await requireAdmin("events.manage");
  return (
    <>
      <PageTitle title="New event" description="Events are created as drafts. Publish when ready." />
      <Card className="p-6"><EventForm types={eventTypes} districts={await districtOpts()} /></Card>
    </>
  );
}
