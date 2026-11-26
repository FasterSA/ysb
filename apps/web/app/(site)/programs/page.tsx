import { CmsPage, cmsMetadata } from "@/components/cms-page";
export const generateMetadata = () => cmsMetadata("programs");
export default function Programs() {
  return <CmsPage slug="programs" />;
}
