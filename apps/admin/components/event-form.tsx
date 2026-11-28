"use client";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "./form";
import { saveEvent } from "@/app/actions/admin";

const dt = (d?: Date | string | null) => (d ? new Date(new Date(d).getTime() + 6 * 3600_000).toISOString().slice(0, 16) : "");
type E = { id: string; title: string; summary: string; description: string; type: string; mode: string; startsAt: Date; endsAt: Date | null; registrationDeadline: Date | null; venue: string; districtId: string | null; organizer: string; capacity: number; waitlistEnabled: boolean; externalUrl: string | null; certificateEnabled: boolean; featured: boolean };
export function EventForm({ e, types, districts }: { e?: E; types: { value: string; label: string }[]; districts: { value: string; label: string }[] }) {
  return (
    <ActionForm action={saveEvent} className="space-y-5">
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <FInput name="title" label="Title" required defaultValue={e?.title} className="md:col-span-2" />
        <FInput name="summary" label="Summary" required defaultValue={e?.summary} className="md:col-span-2" />
        <FTextarea name="description" label="Description (Markdown: ## headings, - lists, **bold**)" required rows={8} defaultValue={e?.description} className="md:col-span-2" />
        <FSelect name="type" label="Event type" options={types} defaultValue={e?.type ?? "MEETUP"} />
        <FSelect name="mode" label="Format" options={[{ value: "IN_PERSON", label: "In person" }, { value: "ONLINE", label: "Online" }, { value: "HYBRID", label: "Hybrid" }]} defaultValue={e?.mode ?? "IN_PERSON"} />
        <FInput name="startsAt" label="Starts (Dhaka time)" type="datetime-local" required defaultValue={dt(e?.startsAt)} />
        <FInput name="endsAt" label="Ends" type="datetime-local" defaultValue={dt(e?.endsAt)} />
        <FInput name="registrationDeadline" label="Registration deadline" type="datetime-local" defaultValue={dt(e?.registrationDeadline)} />
        <FInput name="capacity" label="Capacity" type="number" min={1} required defaultValue={e?.capacity ?? 100} />
        <FInput name="venue" label="Venue" required defaultValue={e?.venue} />
        <FSelect name="districtId" label="District" placeholder="Online / none" options={districts} defaultValue={e?.districtId ?? ""} />
        <FInput name="organizer" label="Organiser" defaultValue={e?.organizer ?? "Youth Startup Bangladesh"} />
        <FInput name="externalUrl" label="External registration link (optional)" defaultValue={e?.externalUrl ?? ""} hint="If set, members register on the organiser's site." />
      </div>
      <div className="flex flex-wrap gap-6">
        <FCheckbox name="waitlistEnabled" label="Enable waitlist when full" defaultChecked={e?.waitlistEnabled ?? true} />
        <FCheckbox name="certificateEnabled" label="Issue participation certificates on check-in" defaultChecked={e?.certificateEnabled} />
        <FCheckbox name="featured" label="Feature on homepage" defaultChecked={e?.featured} />
      </div>
      <Submit>{e ? "Save changes" : "Create draft event"}</Submit>
    </ActionForm>
  );
}
