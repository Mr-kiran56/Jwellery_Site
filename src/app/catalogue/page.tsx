import { CatalogueBrowser } from "@/components/CatalogueBrowser";

export const dynamic = "force-dynamic";

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    gender?: string;
    featured?: string;
    design?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <CatalogueBrowser
      initialSearch={params.q || params.design || ""}
      initialGender={params.gender || "All"}
      initialFeaturedOnly={params.featured === "1"}
    />
  );
}
