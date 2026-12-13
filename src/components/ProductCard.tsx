"use client";

import React from "react";
import Link from "next/link";
import { Heart, Pencil, Play, Share2, Trash2 } from "lucide-react";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";
import type { Product } from "@/lib/types";
import {
  buildProductWhatsAppMessage,
  buildWhatsAppUrl,
  toAbsoluteSiteUrl,
} from "@/lib/whatsapp";

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const {
    snapshot,
    isAdmin,
    openAdminEdit,
    refreshCatalogue,
    favouriteIds,
    toggleFavourite,
  } = useCatalogue();

  const primaryImage =
    product.images.find((m) => m.media_type !== "video") || product.images[0];
  const hasVideo = product.images.some((m) => m.media_type === "video");
  const photoCount = product.images.filter((m) => m.media_type !== "video").length;
  const category = snapshot.categories.find((c) => c.id === product.category_id);
  const subcategory = snapshot.subcategories.find(
    (s) => s.id === product.subcategory_id
  );
  const isFavourite = favouriteIds.includes(product.id);

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Delete "${product.name}" from the catalogue?`)) return;
    const res = await fetch(`/api/products/${product.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshCatalogue();
    }
  };

  const isPortrait = primaryImage?.orientation === "portrait";

  const handleQuickShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const productUrl = toAbsoluteSiteUrl(`/product/${product.id}`, origin);
    const message = buildProductWhatsAppMessage({
      product,
      categoryName: category?.name,
      subcategoryName: subcategory?.name,
      productUrl,
      origin,
    });
    const contacts = (snapshot.whatsapp_contacts ?? []).filter((c) => c.number);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} (${product.design_code})`,
          text: message,
          url: productUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    const url = buildWhatsAppUrl(contacts[0]?.number, message);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <Link
      href={`/product/${product.id}`}
      className="group relative flex flex-col bg-white rounded-xl sm:rounded-2xl border border-[#B79555]/20 shadow-[0_2px_12px_rgba(40,37,34,0.04)] hover:shadow-[0_10px_30px_rgba(100,30,43,0.09)] hover:border-[#B79555]/50 transition-all duration-300 cursor-pointer overflow-hidden"
    >
      {/* Image Container */}
      <div
        className={`relative w-full overflow-hidden ${
          isPortrait ? "aspect-[4/5]" : "aspect-square"
        }`}
      >
        <FlexImage
          src={
            primaryImage?.thumbnail_url ||
            primaryImage?.poster_url ||
            primaryImage?.image_url ||
            ""
          }
          alt={product.name}
          width={primaryImage?.width}
          height={primaryImage?.height}
          orientation={primaryImage?.orientation}
          mode="card"
          priority={priority}
        />

        {/* Top Left Badges (Admin statuses only) */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap gap-1.5">
          {!product.is_active && isAdmin && (
            <span className="rounded-full bg-amber-600/90 px-2 py-0.5 text-[10px] font-medium text-white">
              Hidden
            </span>
          )}
          {product.is_unclassified && isAdmin && (
            <span className="rounded-full bg-stone-800/90 px-2 py-0.5 text-[10px] font-medium text-amber-200">
              Unclassified
            </span>
          )}
        </div>

        {/* Quick Share & Favourite Buttons */}
        <button
          type="button"
          aria-label="Share design"
          title="Share or enquire on WhatsApp"
          onClick={handleQuickShare}
          className="absolute top-2.5 right-12 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#166534] hover:bg-white shadow-sm backdrop-blur-md transition-all"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>

        {/* Favourite Heart Button */}
        <button
          type="button"
          aria-label={isFavourite ? "Remove from wishlist" : "Save to wishlist"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavourite(product.id);
          }}
          className={`absolute top-2.5 right-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all ${
            isFavourite
              ? "bg-[#641E2B] text-white shadow-md"
              : "bg-white/85 text-[#282522]/75 hover:bg-white hover:text-[#641E2B] shadow-sm"
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavourite ? "fill-current" : ""}`} />
        </button>

        {/* Multi-media / Video badge */}
        {(photoCount > 1 || hasVideo) && (
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5">
            {photoCount > 1 && (
              <span className="rounded-full bg-black/55 backdrop-blur-sm px-2 py-0.5 text-[10px] font-medium text-white">
                {photoCount} Photos
              </span>
            )}
            {hasVideo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#641E2B]/90 backdrop-blur-sm px-2 py-0.5 text-[10px] font-medium text-[#FAF8F3]">
                <Play className="w-2.5 h-2.5 fill-current" />
                Video
              </span>
            )}
          </div>
        )}

        {/* Admin-Only Quick Action Controls (Hidden for Public Viewers) */}
        {isAdmin && (
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5"
          >
            <button
              type="button"
              title="Edit design"
              onClick={() => openAdminEdit(product)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#282522]/85 text-[#FAF8F3] hover:bg-[#641E2B] shadow transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Delete design"
              onClick={handleDelete}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-red-700/90 text-white hover:bg-red-800 shadow transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Product Info (Strictly Showcase — No Prices or Cart) */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 border-t border-[#FAF8F3]">
        <div>
          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#8A6D3B] font-medium">
            <span className="truncate">
              {category?.name || "Unclassified"}
              {subcategory ? ` · ${subcategory.name}` : ""}
            </span>
            <span className="shrink-0 rounded bg-[#FAF8F3] px-1.5 py-0.5 text-[9px] text-[#641E2B] border border-[#B79555]/25">
              {product.gender === "Both" ? "Unisex" : product.gender}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-sm sm:text-base font-medium text-[#282522] leading-snug line-clamp-2 group-hover:text-[#641E2B] transition-colors">
            {product.name}
          </h3>
          {(product.purity || product.weight_grams || product.metal_color) && (
            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-[#641E2B]/85">
              {product.purity && (
                <span className="rounded bg-[#FAF8F3] px-1.5 py-0.5 border border-[#B79555]/20">
                  {product.purity}
                </span>
              )}
              {product.weight_grams && (
                <span className="rounded bg-[#FAF8F3] px-1.5 py-0.5 border border-[#B79555]/20">
                  {product.weight_grams}
                </span>
              )}
              {product.metal_color && (
                <span className="rounded bg-[#FAF8F3] px-1.5 py-0.5 border border-[#B79555]/20 hidden sm:inline">
                  {product.metal_color}
                </span>
              )}
            </div>
          )}
          {product.description && (
            <p className="mt-1 text-xs text-[#282522]/65 line-clamp-2 hidden sm:block">
              {product.description}
            </p>
          )}
        </div>
        <div className="mt-2.5 pt-2 border-t border-[#B79555]/15 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-[#282522]/60">
          <span className="truncate whitespace-nowrap">
            <span className="hidden sm:inline">Code: </span>
            {product.design_code}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-[#B79555]/50 bg-[#FAF8F3] px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium text-[#641E2B] group-hover:bg-[#641E2B] group-hover:border-[#641E2B] group-hover:text-white transition-colors">
            View Design
          </span>
        </div>
      </div>
    </Link>
  );
}
