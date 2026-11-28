import { Card, PageTitle } from "@ysb/ui";
import { BusinessForm } from "@/components/business-form";
import { createBusinessAction } from "@/app/actions/member";
import { getCategories, getGeo } from "@/lib/geo";
import { requireActor } from "@/lib/session";

export default async function NewBusiness() {
  await requireActor("/dashboard/businesses/new");
  const [cats, geo] = await Promise.all([getCategories(), getGeo()]);
  return (
    <>
      <PageTitle title="Add a business" description="Register a venture you own or co-founded. It's listed as Pending until an administrator verifies it." />
      <Card className="p-6 md:p-8">
        <BusinessForm action={createBusinessAction} submitLabel="Create business" categories={cats.map((c) => ({ value: c.id, label: c.name }))} districts={geo.districts.map((d) => ({ value: d.id, label: d.name }))} />
      </Card>
    </>
  );
}
