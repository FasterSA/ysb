import Link from "next/link";
import { members, FOUNDER_TYPES } from "@ysb/core";
import { Alert, Avatar, Card, CardHeader, PageTitle } from "@ysb/ui";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { updateProfileAction, uploadPhotoAction } from "@/app/actions/member";
import { getGeo } from "@/lib/geo";
import { requireActor } from "@/lib/session";
import { mediaUrl } from "@/lib/media";

export default async function Profile({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const actor = await requireActor();
  const [p, geo] = await Promise.all([members.myProfile(actor), getGeo()]);
  const f = p.user.founder;
  return (
    <>
      <PageTitle title="My profile" description={<>Visible at <Link className="text-brand-700" href={`/founders/${p.slug}`}>/founders/{p.slug}</Link> according to your privacy settings.</>} />
      {(await searchParams).welcome && <Alert tone="success" className="mb-6">Welcome to YSB! Complete your profile so other founders can find you.</Alert>}
      {p.isMinor && (
        <Alert tone="info" className="mb-6" title="Your profile is private">
          Members under 18 are private by default and never appear in public search. Your contact details, address and photo are never published.
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <Card className="p-6">
          <ActionForm action={updateProfileAction} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <FInput name="fullName" label="Full name" required defaultValue={p.fullName} />
              <FInput name="headline" label="Headline" defaultValue={p.headline ?? ""} placeholder="Founder, KrishiLink" />
              <FTextarea name="bio" label="About you" className="md:col-span-2" rows={4} defaultValue={p.bio ?? ""} />
              <FSelect name="districtId" label="District" placeholder="Select" options={geo.districts.map((d) => ({ value: d.id, label: d.name }))} defaultValue={p.districtId ?? ""} />
              <FInput name="upazila" label="Upazila" defaultValue="" hint="Optional" />
              <FInput name="education" label="Education" defaultValue={p.education ?? ""} className="md:col-span-2" />
              <FInput name="skills" label="Skills & expertise" hint="Comma separated" defaultValue={p.skills.join(", ")} />
              <FInput name="interests" label="Entrepreneurial interests" hint="Comma separated" defaultValue={p.interests.join(", ")} />
              <FInput name="languages" label="Languages" hint="Comma separated" defaultValue={p.languages.join(", ")} />
              <FInput name="website" label="Website" defaultValue={p.website ?? ""} />
              <FInput name="linkedin" label="LinkedIn" defaultValue={p.linkedin ?? ""} />
            </div>
            <fieldset className="grid gap-5 border-t border-ink-100 pt-6 md:grid-cols-2">
              <legend className="mb-4 text-sm font-semibold">Founder details</legend>
              <FSelect name="founderType" label="Founder type" options={FOUNDER_TYPES.map((t) => ({ value: t, label: t }))} defaultValue={f?.founderType ?? "Solo founder"} />
              <FSelect name="ventureStage" label="Venture stage" options={[["IDEA", "Idea Stage"], ["VALIDATION", "Validation Stage"], ["EARLY", "Early Stage"], ["GROWTH", "Growth Stage"], ["ESTABLISHED", "Established Business"]].map(([value, label]) => ({ value, label }))} defaultValue={f?.ventureStage ?? "IDEA"} />
              <FSelect name="availability" label="Availability" options={[{ value: "open", label: "Open to connect" }, { value: "limited", label: "Limited availability" }, { value: "closed", label: "Not available" }]} defaultValue={f?.availability ?? "open"} />
              <FCheckbox name="openToCofounder" label="Open to co-founder conversations" defaultChecked={f?.openToCofounder} className="self-end" />
            </fieldset>
            <fieldset className="space-y-4 border-t border-ink-100 pt-6">
              <legend className="mb-4 text-sm font-semibold">Privacy</legend>
              {p.isMinor ? (
                <p className="text-sm text-ink-500">Privacy settings are fixed for members under 18.</p>
              ) : (
                <>
                  <FSelect name="visibility" label="Who can see my profile" options={[{ value: "PUBLIC", label: "Everyone" }, { value: "MEMBERS", label: "Logged-in members only" }, { value: "PRIVATE", label: "Only me" }]} defaultValue={p.visibility} />
                  <FCheckbox name="showInDirectory" label="Show me in the founder directory" defaultChecked={p.showInDirectory} />
                </>
              )}
              <FCheckbox name="showConnections" label="Show my connections on my profile" defaultChecked={p.showConnections} />
              <p className="text-xs text-ink-500">Email addresses and phone numbers are never public.</p>
            </fieldset>
            <Submit>Save changes</Submit>
          </ActionForm>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Photo" />
          <div className="space-y-4 p-5">
            <Avatar name={p.fullName} src={mediaUrl(p.photoKey)} size={96} />
            <ActionForm action={uploadPhotoAction} className="space-y-3">
              <FInput name="photo" label="Change photo" type="file" accept="image/jpeg,image/png,image/webp" hint="JPG, PNG or WebP · max 3 MB" />
              <Submit size="sm" variant="outline">
                Upload
              </Submit>
            </ActionForm>
            {p.isMinor && <p className="text-xs text-ink-500">Photos of members under 18 are never published.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
