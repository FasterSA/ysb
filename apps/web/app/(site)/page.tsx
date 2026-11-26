import { CmsPage, cmsMetadata } from "@/components/cms-page";
export const generateMetadata = () => cmsMetadata("home");
export default function Home() {
  return <CmsPage slug="home" />;
}
