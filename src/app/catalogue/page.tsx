import { CatalogueBrowser } from "@/components/CatalogueBrowser";
import { queryProductsPage } from "@/lib/data-store";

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
  const search = params.q || params.design || "";
  const gender = params.gender || "All";
  const featuredOnly = params.featured === "1";

  const initialPage = await queryProductsPage({
    offset: 0,
    limit: 20,
    q: search || undefined,
    gender,
    featuredOnly,
    includeInactive: false,
  });

  return (
    <CatalogueBrowser
      initialSearch={search}
      initialGender={gender}
      initialFeaturedOnly={featuredOnly}
      initialPage={initialPage}
    />
  );
}
