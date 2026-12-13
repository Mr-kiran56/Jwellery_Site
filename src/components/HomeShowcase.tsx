"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw, Sparkles } from "lucide-react";
import type { HomeShowcaseData, Product, ProductPageResult } from "@/lib/types";
import { useCatalogue } from "./CatalogueProvider";
import { CategoryIcon } from "./CategoryIcon";
import { FlexImage } from "./FlexImage";
import { HeroCarousel } from "./HeroCarousel";
import { ProductCard } from "./ProductCard";

/** Deterministic-per-mount shuffle helper for Popular Jewellery Designs */
function pickShuffled<T>(items: T[], count: number, seed: number): T[] {
  const arr = [...items];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

export function HomeShowcase({ showcase }: { showcase: HomeShowcaseData }) {
  const { snapshot, recentlyViewedIds } = useCatalogue();
  const [shuffleSeed, setShuffleSeed] = useState(107);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);

  const popularDesigns = useMemo(
    () => pickShuffled(showcase.popularPool, 10, shuffleSeed),
    [showcase.popularPool, shuffleSeed]
  );

  // Lazy-load recently viewed thumbnails ONLY when user has history
  useEffect(() => {
    const ids = recentlyViewedIds.slice(0, 5);
    if (ids.length === 0) {
      setRecentlyViewed([]);
      return;
    }

    const localKnown = new Map<string, Product>();
    for (const p of [
      ...showcase.featuredProducts,
      ...showcase.latestArrivals,
      ...showcase.popularPool,
    ]) {
      localKnown.set(p.id, p);
    }

    const missing = ids.filter((id) => !localKnown.has(id));
    if (missing.length === 0) {
      setRecentlyViewed(
        ids.map((id) => localKnown.get(id)).filter((p): p is Product => Boolean(p))
      );
      return;
    }

    let cancelled = false;
    fetch(`/api/products?ids=${encodeURIComponent(ids.join(","))}`)
      .then((res) => (res.ok ? (res.json() as Promise<ProductPageResult>) : null))
      .then((data) => {
        if (!cancelled && data) {
          setRecentlyViewed(data.products.slice(0, 5));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    recentlyViewedIds,
    showcase.featuredProducts,
    showcase.latestArrivals,
    showcase.popularPool,
  ]);

  const ladiesPreviewImg =
    showcase.ladiesPreviewImg || snapshot.hero_banners[2]?.image_url || "";
  const gentsPreviewImg =
    showcase.gentsPreviewImg || snapshot.hero_banners[1]?.image_url || "";

  return (
    <div className="pb-6">
      {/* 1. Hero Carousel / Homepage Banner Slider */}
      <HeroCarousel />

      {/* 2. Explore Jewellery Categories */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-[11px] uppercase tracking-[0.26em] text-[#8A6D3B] font-semibold">
            Find Your Perfect Match
          </span>
          <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-semibold text-[#282522]">
            Explore Jewellery Categories
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#282522]/65">
            Browse our signature collections crafted for bridal grandeur,
            festive grace, and everyday poise.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {snapshot.categories.map((cat) => {
            const count = snapshot.categoryCounts?.[cat.id] ?? 0;
            const cover =
              cat.cover_image || showcase.categoryCovers[cat.id] || "";

            return (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group flex flex-col items-center rounded-2xl border border-[#B79555]/25 bg-white p-2.5 sm:p-3 text-center shadow-[0_2px_10px_rgba(40,37,34,0.03)] hover:border-[#641E2B]/60 hover:shadow-md transition-all"
              >
                <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#FAF8F3] flex items-center justify-center">
                  {cover ? (
                    <FlexImage
                      src={cover}
                      alt={cat.name}
                      mode="card"
                      priority
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-[#641E2B]/80">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white border border-[#B79555]/35 shadow-xs group-hover:scale-105 transition-transform">
                        <CategoryIcon slug={cat.slug} className="w-8 h-8" />
                      </span>
                      <span className="mt-2 text-[10px] uppercase tracking-[0.16em] text-[#8A6D3B]">
                        Collection
                      </span>
                    </div>
                  )}
                </div>
                <h3 className="mt-2.5 font-display text-sm sm:text-base font-medium text-[#282522] group-hover:text-[#641E2B] leading-tight line-clamp-2">
                  {cat.name}
                </h3>
                <span className="mt-0.5 text-[11px] text-[#8A6D3B]">
                  {count > 0 ? `${count} designs` : "Explore"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Jewellery */}
      {showcase.featuredProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex items-end justify-between gap-4 mb-5 sm:mb-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#8A6D3B] font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#B79555]" />
                Curated Signatures
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
                Featured Jewellery
              </h2>
            </div>
            <Link
              href="/catalogue?featured=1"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#641E2B] hover:text-[#B79555] shrink-0"
            >
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {showcase.featuredProducts.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 4}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Browse by Ladies and Gents */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16">
        <div className="text-center mb-6">
          <span className="text-[11px] uppercase tracking-[0.24em] text-[#8A6D3B] font-semibold">
            Styled For You
          </span>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
            Browse by Ladies &amp; Gents
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <Link
            href="/catalogue?gender=Ladies"
            className="group relative overflow-hidden rounded-3xl border border-[#B79555]/35 bg-[#3D0E18] min-h-[240px] sm:min-h-[290px] flex items-end p-6 sm:p-8 shadow-lg"
          >
            {ladiesPreviewImg && (
              <img
                src={ladiesPreviewImg}
                alt="Ladies Jewellery Collection"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover object-top opacity-70 group-hover:scale-105 transition-transform duration-700"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#24090F]/95 via-[#24090F]/45 to-transparent" />
            <div className="relative z-10">
              <span className="text-[11px] uppercase tracking-[0.24em] text-[#DFCA9F]">
                Bridal · Festive · Daily Elegance
              </span>
              <h3 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-[#FAF8F3]">
                Ladies Collection
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#FAF8F3]/80 max-w-sm">
                Bangles, necklets, pendants, side mopu, earrings, rings &amp;
                mangalsutra dollars.
              </p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#641E2B] group-hover:bg-[#DFCA9F] transition-colors">
                Explore Ladies <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>

          <Link
            href="/catalogue?gender=Gents"
            className="group relative overflow-hidden rounded-3xl border border-[#B79555]/35 bg-[#282522] min-h-[240px] sm:min-h-[290px] flex items-end p-6 sm:p-8 shadow-lg"
          >
            {gentsPreviewImg && (
              <img
                src={gentsPreviewImg}
                alt="Gents Jewellery Collection"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-contain object-right-top p-6 opacity-85 group-hover:scale-105 transition-transform duration-700"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#1A1816]/95 via-[#1A1816]/75 to-transparent" />
            <div className="relative z-10">
              <span className="text-[11px] uppercase tracking-[0.24em] text-[#DFCA9F]">
                Architectural · Bold · Refined
              </span>
              <h3 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-[#FAF8F3]">
                Gents Collection
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#FAF8F3]/80 max-w-sm">
                Distinguished bands, signets, navratna rings, kadas, pendants
                and bracelets.
              </p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#282522] group-hover:bg-[#DFCA9F] transition-colors">
                Explore Gents <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* 5. Latest Arrivals */}
      {showcase.latestArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex items-end justify-between gap-4 mb-5 sm:mb-7">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#8A6D3B] font-semibold">
                Freshly Added
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
                Latest Arrivals
              </h2>
            </div>
            <Link
              href="/catalogue"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#641E2B] hover:text-[#B79555] shrink-0"
            >
              Browse All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {showcase.latestArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Popular Jewellery Designs */}
      {popularDesigns.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex items-end justify-between gap-4 mb-5 sm:mb-7">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#8A6D3B] font-semibold">
                Inspiring Picks
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
                Popular Jewellery Designs
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 37)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#B79555]/45 bg-white px-3.5 py-1.5 text-xs font-medium text-[#641E2B] hover:bg-[#FAF8F3] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Shuffle Mix
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {popularDesigns.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Recently Viewed Products */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex items-end justify-between mb-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#282522]">
              Recently Viewed
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {recentlyViewed.map((item) => (
              <Link
                key={item.id}
                href={`/product/${item.id}`}
                className="group text-left rounded-xl border border-[#B79555]/25 bg-white p-2 hover:border-[#641E2B]/50 transition-all"
              >
                <div className="aspect-square rounded-lg overflow-hidden">
                  <FlexImage
                    src={
                      item.images[0]?.thumbnail_url ||
                      item.images[0]?.image_url ||
                      ""
                    }
                    alt={item.name}
                    width={item.images[0]?.width}
                    height={item.images[0]?.height}
                    mode="card"
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-[#282522] truncate group-hover:text-[#641E2B]">
                  {item.name}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
