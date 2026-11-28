import { CmsPage, cmsMetadata } from "@/components/cms-page";
export const generateMetadata = () => cmsMetadata("trust");
export default function Trust() {
  return <CmsPage slug="trust" />;
}
