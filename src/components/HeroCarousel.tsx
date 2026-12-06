"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";
import type { HeroBanner } from "@/lib/types";

export function HeroCarousel() {
  const { snapshot } = useCatalogue();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Use active admin-managed banners + curated random spotlight if banners are sparse
  const slides: HeroBanner[] = useMemo(() => {
    const activeBanners = snapshot.hero_banners.filter((b) => b.is_active);
    if (activeBanners.length > 0) return activeBanners;

    // Fallback spotlight slides built from active products if no banners exist yet
    return snapshot.products
      .filter((p) => p.is_active && p.images[0])
      .slice(0, 4)
      .map((p, idx) => ({
        id: `fallback-${p.id}`,
        title: p.name,
        subtitle: p.description || "Curated signature design from our collection.",
        cta_label: "Explore Design",
        link_url: "/catalogue",
        image_url: p.images[0].image_url,
        storage_path: p.images[0].storage_path,
        width: p.images[0].width,
        height: p.images[0].height,
        aspect_ratio: p.images[0].aspect_ratio,
        orientation: p.images[0].orientation,
        focal_point: "center",
        sort_order: idx + 1,
        is_active: true,
        created_at: p.created_at,
        updated_at: p.updated_at,
      }));
  }, [snapshot.hero_banners, snapshot.products]);

  const total = slides.length;

  const goTo = useCallback(
    (idx: number) => {
      if (total === 0) return;
      setActiveIndex((idx + total) % total);
    },
    [total]
  );

  useEffect(() => {
    if (paused || total <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [paused, total]);

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  if (total === 0) return null;

  return (
    <section
      aria-label="Featured jewellery showcase banners"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        const end = e.changedTouches[0]?.clientX ?? null;
        if (start !== null && end !== null) {
          const delta = end - start;
          if (delta > 45) goTo(activeIndex - 1);
          else if (delta < -45) goTo(activeIndex + 1);
        }
        touchStartX.current = null;
        setPaused(false);
      }}
      className="relative w-full mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5"
    >
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#B79555]/30 bg-[#241015] shadow-[0_14px_40px_rgba(40,37,34,0.12)]">
        {/* Slides Track */}
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="relative w-full shrink-0 h-[320px] sm:h-[400px] md:h-[460px] lg:h-[500px]"
            >
              <FlexImage
                src={slide.image_url}
                alt={slide.title}
                width={slide.width}
                height={slide.height}
                orientation={slide.orientation}
                focalPoint={slide.focal_point}
                mode="banner"
                priority={idx === 0}
              />

              {/* Luxury Editorial Overlay */}
              <div className="absolute inset-0 z-10 flex items-end md:items-center pointer-events-none">
                <div className="w-full p-5 sm:p-10 md:p-14 bg-gradient-to-t from-[#1D0B10]/90 via-[#1D0B10]/45 to-transparent md:bg-none md:max-w-xl">
                  <span className="inline-block rounded-full border border-[#DFCA9F]/45 bg-[#641E2B]/75 backdrop-blur-sm px-3 py-1 text-[10px] sm:text-xs uppercase tracking-[0.22em] text-[#DFCA9F]">
                    Signature Showcase
                  </span>
                  <h1 className="mt-2.5 sm:mt-3 font-display text-2xl sm:text-4xl lg:text-5xl font-semibold text-[#FAF8F3] leading-tight drop-shadow-sm">
                    {slide.title}
                  </h1>
                  {slide.subtitle && (
                    <p className="mt-2 text-xs sm:text-sm md:text-base text-[#FAF8F3]/85 max-w-md line-clamp-2">
                      {slide.subtitle}
                    </p>
                  )}
                  <div className="mt-4 sm:mt-6 pointer-events-auto">
                    <Link
                      href={slide.link_url || "/catalogue"}
                      className="inline-flex items-center gap-2 rounded-full bg-[#641E2B] border border-[#B79555]/60 px-5 sm:px-7 py-2.5 sm:py-3 text-xs sm:text-sm font-medium tracking-wider uppercase text-[#FAF8F3] hover:bg-[#FAF8F3] hover:text-[#641E2B] transition-all shadow-lg"
                    >
                      {slide.cta_label || "Explore Collection"}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop & Tablet Prev/Next Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous banner"
              onClick={() => goTo(activeIndex - 1)}
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full bg-white/85 text-[#641E2B] hover:bg-white shadow-md backdrop-blur-sm transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              onClick={() => goTo(activeIndex + 1)}
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full bg-white/85 text-[#641E2B] hover:bg-white shadow-md backdrop-blur-sm transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Diamond Pagination Indicators (Tanishq-inspired) */}
      {total > 1 && (
        <div className="mt-3.5 flex items-center justify-center gap-2.5">
          {slides.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show banner ${idx + 1}: ${slide.title}`}
                onClick={() => goTo(idx)}
                className={`transition-all duration-300 ${
                  active
                    ? "h-2.5 w-6 rounded-full bg-[#641E2B]"
                    : "h-2.5 w-2.5 rotate-45 bg-[#B79555]/45 hover:bg-[#B79555]"
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
