"use client";
import { ActionForm, FCheckbox, FInput, FSelect, FTextarea, Submit } from "./form";
import type { ActionState } from "@/lib/action";

type Opt = { value: string; label: string };
type B = { id?: string; name?: string; tagline?: string | null; description?: string; categoryId?: string; industry?: string | null; businessModel?: string | null; products?: string[]; targetMarket?: string | null; foundedYear?: number | null; website?: string | null; socialLinks?: unknown; stage?: string; districtId?: string | null; upazila?: string | null; traction?: string | null; investorVisible?: boolean };

export function BusinessForm({ action, categories, districts, b, submitLabel }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; categories: Opt[]; districts: Opt[]; b?: B; submitLabel: string }) {
  const social = (b?.socialLinks ?? {}) as Record<string, string | null>;
  return (
    <ActionForm action={action} className="space-y-6">
      {b?.id && <input type="hidden" name="id" value={b.id} />}
      <div className="grid gap-5 md:grid-cols-2">
        <FInput name="name" label="Business name" required defaultValue={b?.name} />
        <FInput name="tagline" label="Tagline" defaultValue={b?.tagline ?? ""} maxLength={160} />
        <FTextarea name="description" label="Description" required className="md:col-span-2" rows={5} defaultValue={b?.description} />
        <FSelect name="categoryId" label="Category" required placeholder="Choose a category" options={categories} defaultValue={b?.categoryId} />
        <FInput name="industry" label="Industry" defaultValue={b?.industry ?? ""} />
        <FSelect name="stage" label="Business stage" required options={[["IDEA", "Idea Stage"], ["VALIDATION", "Validation Stage"], ["EARLY", "Early Stage"], ["GROWTH", "Growth Stage"], ["ESTABLISHED", "Established Business"]].map(([value, label]) => ({ value, label }))} defaultValue={b?.stage ?? "IDEA"} />
        <FInput name="foundedYear" label="Founded year" type="number" min={1990} max={new Date().getFullYear()} defaultValue={b?.foundedYear ?? ""} />
        <FInput name="businessModel" label="Business model" defaultValue={b?.businessModel ?? ""} placeholder="e.g. Marketplace commission" />
        <FInput name="targetMarket" label="Target market" defaultValue={b?.targetMarket ?? ""} />
        <FInput name="products" label="Products & services" hint="Separate with commas" className="md:col-span-2" defaultValue={b?.products?.join(", ") ?? ""} />
        <FSelect name="districtId" label="District" required placeholder="Choose a district" options={districts} defaultValue={b?.districtId ?? ""} />
        <FInput name="upazila" label="Upazila" defaultValue={b?.upazila ?? ""} />
        <FInput name="website" label="Website" placeholder="example.com" defaultValue={b?.website ?? ""} />
        <FInput name="facebook" label="Facebook page" defaultValue={social.facebook ?? ""} />
        <FInput name="linkedin" label="LinkedIn" defaultValue={social.linkedin ?? ""} />
        <FTextarea name="traction" label="Traction (optional)" rows={3} className="md:col-span-2" defaultValue={b?.traction ?? ""} />
      </div>
      <FCheckbox name="investorVisible" label="Let approved investors discover this business once verified" description="You always decide whether to accept an introduction." defaultChecked={b?.investorVisible} />
      <Submit>{submitLabel}</Submit>
    </ActionForm>
  );
}
