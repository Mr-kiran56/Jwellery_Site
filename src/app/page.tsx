import { HomeShowcase } from "@/components/HomeShowcase";
import { getHomeShowcaseData } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const showcase = await getHomeShowcaseData();
  return <HomeShowcase showcase={showcase} />;
}
