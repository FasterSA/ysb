import { CmsPage, cmsMetadata } from "@/components/cms-page";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return cmsMetadata((await params).slug);
}
export default async function CustomPage({ params }: { params: Promise<{ slug: string }> }) {
  return <CmsPage slug={(await params).slug} />;
}
