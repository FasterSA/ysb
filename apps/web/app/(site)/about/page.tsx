import { CmsPage, cmsMetadata } from "@/components/cms-page";
export const generateMetadata = () => cmsMetadata("about");
export default function About() {
  return <CmsPage slug="about" />;
}
