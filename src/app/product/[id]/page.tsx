import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/ProductDetailView";
import { BRAND_CONFIG } from "@/config/brand";
import { isAdminAuthenticated } from "@/lib/auth";
import { getProductDetailBundle } from "@/lib/data-store";
import { getPrimaryImageUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const isAdmin = await isAdminAuthenticated();
  const bundle = await getProductDetailBundle(id, isAdmin);
  const brandTitle = `${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle}`;

  if (!bundle) {
    return {
      title: `Design Not Found | ${brandTitle}`,
    };
  }

  const { product } = bundle;
  const imageUrl = getPrimaryImageUrl(product);
  const specSummary = [
    product.design_code,
    product.purity,
    product.weight_grams,
    product.gender === "Both" ? "Ladies & Gents" : product.gender,
  ]
    .filter(Boolean)
    .join(" · ");

  const description =
    product.description ||
    `${product.name} (${specSummary}) — ${brandTitle}`;

  return {
    title: `${product.name} (${product.design_code}) | ${brandTitle}`,
    description,
    openGraph: {
      title: `${product.name} · ${product.design_code}`,
      description,
      type: "website",
      ...(imageUrl
        ? {
            images: [
              {
                url: imageUrl,
                alt: product.name,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title: `${product.name} · ${product.design_code}`,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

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
