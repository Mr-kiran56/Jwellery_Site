import { notFound } from "next/navigation";
import { CatalogueBrowser } from "@/components/CatalogueBrowser";
import { PRIMARY_CATEGORY_SPECS } from "@/lib/category-rules";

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

  const matched = PRIMARY_CATEGORY_SPECS.find((c) => c.slug === slug);
  if (!matched) {
    notFound();
  }

  return (
    <CatalogueBrowser
      initialCategorySlug={slug}
      initialSubcategorySlug={query.sub || ""}
      initialGender={matched.fixed_gender || query.gender || "All"}
    />
  );
}
