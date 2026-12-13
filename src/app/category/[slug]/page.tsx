import { notFound } from "next/navigation";
import { CatalogueBrowser } from "@/components/CatalogueBrowser";
import { getCatalogueMeta, queryProductsPage } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sub?: string; gender?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  const meta = await getCatalogueMeta();
  const matched = meta.categories.find((c) => c.slug === slug);
  if (!matched) {
    notFound();
  }

  const initialGender = matched.fixed_gender || query.gender || "All";
  const initialPage = await queryProductsPage({
    offset: 0,
    limit: 20,
    categoryId: matched.id,
    subcategorySlug: query.sub || undefined,
    gender: initialGender,
    includeInactive: false,
  });

  return (
    <CatalogueBrowser
      initialCategorySlug={slug}
      initialSubcategorySlug={query.sub || ""}
      initialGender={initialGender}
      initialPage={initialPage}
    />
  );
}
