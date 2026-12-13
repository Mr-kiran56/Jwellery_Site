import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/ProductDetailView";
import { isAdminAuthenticated } from "@/lib/auth";
import { getProductDetailBundle } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const isAdmin = await isAdminAuthenticated();
  const bundle = await getProductDetailBundle(id, isAdmin);

  if (!bundle) {
    notFound();
  }

  return (
    <ProductDetailView
      product={bundle.product}
      initialRelated={bundle.relatedProducts}
    />
  );
}
