"use client";
import { useState } from "react";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "@/components/form";
import { FormSection } from "@/components/form-layout";
import { campusApplyAction } from "@/app/actions/member";

type Div = { id: string; name: string; districts: { id: string; name: string }[] };
export function CampusApplyForm({ divisions, organiserName }: { divisions: Div[]; organiserName: string }) {
  const [div, setDiv] = useState("");
  const [type, setType] = useState("UNIVERSITY");
  const districts = divisions.find((d) => d.id === div)?.districts ?? [];
  const school = type === "SCHOOL";
  return (
    <ActionForm action={campusApplyAction} className="space-y-10">
      <FormSection n={1} title="Institution">
        <FInput name="institutionName" label="Institution name" required autoComplete="organization" />
        <div className="grid gap-5 sm:grid-cols-2">
          <FSelect name="institutionType" label="Institution type" required options={[["UNIVERSITY", "University"], ["COLLEGE", "College"], ["SCHOOL", "School"], ["MADRASAH", "Madrasah"], ["POLYTECHNIC", "Polytechnic"], ["OTHER", "Other"]].map(([value, label]) => ({ value, label }))} defaultValue="UNIVERSITY" onChange={(e) => setType(e.target.value)} />
          <span className="hidden sm:block" />
          <FSelect name="divisionId" label="Division" required placeholder="Select a division" options={divisions.map((d) => ({ value: d.id, label: d.name }))} onChange={(e) => setDiv(e.target.value)} />
          <FSelect name="districtId" label="District" required placeholder={div ? "Select a district" : "Select a division first"} options={districts.map((d) => ({ value: d.id, label: d.name }))} disabled={!div} />
        </div>
      </FormSection>
      <FormSection n={2} title="The club">
        <FInput name="clubName" label="Proposed club name" required placeholder="e.g. Meghna Ventures Society" />
        <FTextarea name="proposedActivities" label="Proposed activities" required rows={5} placeholder="Monthly Startup Market, pitch nights, workshops…" hint="A few lines is enough. You can change this later." />
      </FormSection>
      <FormSection n={3} title="People" description={school ? "Schools need a named safeguarding lead." : undefined}>
        <div className="grid gap-5 sm:grid-cols-2">
          <FInput name="organiserName" label="Organiser name" required defaultValue={organiserName} autoComplete="name" />
          <FInput name="facultyAdvisorName" label="Faculty advisor" required />
          <FInput name="facultyAdvisorEmail" label="Faculty advisor email" type="email" required hint="We'll confirm consent with the advisor." />
          <FInput name="safeguardingLeadName" label={`Safeguarding lead${school ? "" : " (if any)"}`} required={school} hint="A named staff member." />
        </div>
      </FormSection>
      <FormSection n={4} title="Confirmation">
        <FCheckbox name="institutionalApproval" label="The institution has approved this club" description={school ? "Required for schools." : "Required for schools; recommended for everyone."} />
        <FCheckbox name="confirm" label="I confirm the information is accurate and the faculty advisor has agreed to support the club." />
      </FormSection>
      <div className="border-t border-ink-200 pt-8">
        <Submit size="lg">Submit application</Submit>
      </div>
    </ActionForm>
  );
}
