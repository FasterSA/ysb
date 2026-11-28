"use client";
import Link from "next/link";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ActionForm, FCheckbox, FChoiceCards, FInput, FPassword, FSelect, Submit } from "@/components/form";
import { registerAction } from "@/app/actions/auth";

function age(dob: string) {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}

const ROLES = [
  { value: "founder", label: "Founder", description: "Building, or about to build, a venture" },
  { value: "student", label: "Student", description: "Exploring ideas and campus clubs" },
  { value: "mentor", label: "Mentor", description: "Sharing experience (18+)" },
  { value: "investor", label: "Investor", description: "Meeting early-stage ventures (18+)" },
];

export function RegisterForm({ districts, allowMinors, defaultRole = "founder" }: { districts: { value: string; label: string }[]; allowMinors: boolean; defaultRole?: string }) {
  const [dob, setDob] = useState("");
  const a = age(dob);
  const minor = a !== null && a < 18;
  return (
    <ActionForm action={registerAction} className="space-y-5">
      <FChoiceCards name="primaryRole" label="I am joining as a…" options={ROLES} defaultValue={defaultRole} />
      <FInput name="fullName" label="Full name" autoComplete="name" required />
      <FInput name="email" label="Email" type="email" autoComplete="email" required />
      <FPassword name="password" label="Password" autoComplete="new-password" required hint="At least 8 characters. A mix of letters, numbers and symbols is stronger." />
      <div className="grid gap-5 sm:grid-cols-2">
        <FInput name="dateOfBirth" label="Date of birth" type="date" required onChange={(e) => setDob(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
        <FSelect name="districtId" label="District" placeholder="Select your district" options={districts} />
      </div>
      {minor && (
        <div className="space-y-4 rounded-[var(--radius-card)] border border-mustard-200 bg-mustard-50 p-4" role="status">
          <p className="flex gap-2 text-small text-mustard-800">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            {allowMinors ? "Members under 18 need a parent or guardian's consent. Your profile stays private and never appears in public search." : "Registration for members under 18 is currently closed."}
          </p>
          {allowMinors && (
            <>
              <FInput name="guardianName" label="Parent or guardian name" />
              <FInput name="guardianEmail" label="Parent or guardian email" type="email" required />
            </>
          )}
        </div>
      )}
      <FCheckbox
        name="acceptTerms"
        label={
          <>
            I agree to the{" "}
            <Link href="/policies/terms" className="font-medium text-brand-700 underline underline-offset-2" target="_blank">
              Terms of Use
            </Link>
            ,{" "}
            <Link href="/policies/privacy" className="font-medium text-brand-700 underline underline-offset-2" target="_blank">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/policies/code-of-conduct" className="font-medium text-brand-700 underline underline-offset-2" target="_blank">
              Code of Conduct
            </Link>
            .
          </>
        }
      />
      <Submit size="lg" className="w-full" pendingText="Creating account…">
        Create account
      </Submit>
    </ActionForm>
  );
}
