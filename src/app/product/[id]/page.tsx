import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/ProductDetailView";
import { isAdminAuthenticated } from "@/lib/auth";
import { getProductById } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const isAdmin = await isAdminAuthenticated();
  const product = await getProductById(id, isAdmin);

  if (!product) {
    notFound();
  }

  return <ProductDetailView product={product} />;
}
