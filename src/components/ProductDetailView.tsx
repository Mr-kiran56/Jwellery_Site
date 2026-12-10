"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  Expand,
  Gem,
  Heart,
  Pencil,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import type { Product } from "@/lib/types";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";
import { ProductCard } from "./ProductCard";

const STYLE_KEYWORDS = [
  "rock",
  "solitaire",
  "diamond",
  "ruby",
  "emerald",
  "amethyst",
  "sapphire",
  "topaz",
  "kundan",
  "meenakari",
  "polki",
  "temple",
  "antique",
  "filigree",
  "floral",
  "camellia",
  "blossom",
  "heart",
  "clover",
  "onyx",
  "evil-eye",
  "nazar",
  "navratna",
  "band",
  "signet",
  "halo",
  "pave",
  "pavé",
  "bangle",
  "choker",
  "collar",
  "lariat",
  "rose",
  "two-tone",
  "dual-tone",
  "enamel",
  "pearl",
  "minimal",
  "bridal",
];

function extractTokens(product: Product): Set<string> {
  const text = `${product.name} ${product.description}`.toLowerCase();
  const tokens = new Set<string>();
  for (const kw of STYLE_KEYWORDS) {
    if (text.includes(kw)) tokens.add(kw);
  }
  for (const w of text.split(/[^a-z0-9]+/)) {
    if (w.length >= 4) tokens.add(w);
  }
  return tokens;
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

function AutoPlayProductVideo({
  src,
  poster,
}: {
  src: string;
  poster?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    el.muted = true;
    el.play().catch(() => {});

    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.muted = true;
            el.play().catch(() => {});
          } else {
            el.pause();
          }
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  return (
    <video
      ref={videoRef}
      key={src}
      src={src}
      poster={poster || undefined}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      controls
      controlsList="nodownload noplaybackrate"
      disablePictureInPicture
      onContextMenu={(e) => e.preventDefault()}
      className="protected-media w-full h-full object-contain"
    />
  );
}

export function ProductDetailView({ product }: { product: Product }) {
  const router = useRouter();
  const {
    snapshot,
    isAdmin,
    openAdminEdit,
    favouriteIds,
    toggleFavourite,
    recentlyViewedIds,
    recordRecentlyViewed,
  } = useCatalogue();

  // Keep synced with live updates if Admin edits this product
  const liveProduct =
    snapshot.products.find((p) => p.id === product.id) || product;

  const [imgIndex, setImgIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [fullscreenGallery, setFullscreenGallery] = useState(false);

  const touchSwipeStartX = useRef<number | null>(null);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartZoom = useRef<number>(1);
  const touchPanOrigin = useRef<{ x: number; y: number } | null>(null);
  const lastTapTime = useRef<number>(0);

  useEffect(() => {
    setImgIndex(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFullscreenGallery(false);
    recordRecentlyViewed(liveProduct.id);
  }, [liveProduct.id, recordRecentlyViewed]);

  const resetZoomPan = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && fullscreenGallery) {
        setFullscreenGallery(false);
        resetZoomPan();
      }
      if (e.key === "ArrowRight") {
        setImgIndex((i) =>
          liveProduct.images.length ? (i + 1) % liveProduct.images.length : 0
        );
        resetZoomPan();
      }
      if (e.key === "ArrowLeft") {
        setImgIndex((i) =>
          liveProduct.images.length
            ? (i - 1 + liveProduct.images.length) % liveProduct.images.length
            : 0
        );
        resetZoomPan();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [liveProduct.images.length, fullscreenGallery]);

  const relatedProducts = useMemo(() => {
    const activeTokens = extractTokens(liveProduct);
    const activeCatId = liveProduct.category_id;

    const candidates = snapshot.products.filter(
      (p) =>
        p.id !== liveProduct.id &&
        p.is_active &&
        !p.is_unclassified &&
        p.images.length > 0
    );

    const scored = candidates.map((p) => {
      let score = 0;
      if (activeCatId && p.category_id === activeCatId) score += 120;
      if (
        liveProduct.product_type_id &&
        p.product_type_id === liveProduct.product_type_id
      ) {
        score += 60;
      }
      if (
        liveProduct.subcategory_id &&
        p.subcategory_id === liveProduct.subcategory_id
      ) {
        score += 40;
      }
      if (p.gender === liveProduct.gender) score += 10;

      const pTokens = extractTokens(p);
      let overlap = 0;
      for (const tok of activeTokens) {
        if (pTokens.has(tok)) overlap++;
      }
      score += overlap * 18;
      return { product: p, score };
    });

    const sameCat = scored
      .filter((s) => activeCatId && s.product.category_id === activeCatId)
      .sort((a, b) => b.score - a.score);

    if (sameCat.length >= 4) {
      return sameCat.slice(0, 4).map((s) => s.product);
    }

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((s) => s.product);
  }, [liveProduct, snapshot.products]);

  const recentlyViewed = useMemo(() => {
    const map = new Map(snapshot.products.map((p) => [p.id, p]));
    return recentlyViewedIds
      .filter((id) => id !== liveProduct.id)
      .map((id) => map.get(id))
      .filter((p): p is Product => Boolean(p && p.is_active))
      .slice(0, 4);
  }, [recentlyViewedIds, snapshot.products, liveProduct.id]);

  const images = liveProduct.images;
  const currentImg = images[imgIndex] || images[0];
  const isVideo = currentImg?.media_type === "video";
  const category = snapshot.categories.find(
    (c) => c.id === liveProduct.category_id
  );
  const subcategory = snapshot.subcategories.find(
    (s) => s.id === liveProduct.subcategory_id
  );
  const productType = snapshot.product_types.find(
    (t) => t.id === liveProduct.product_type_id
  );
  const isFavourite = favouriteIds.includes(liveProduct.id);

  const stepSlide = (dir: 1 | -1) => {
    if (images.length <= 1) return;
    setImgIndex((i) => (i + dir + images.length) % images.length);
    resetZoomPan();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isVideo) return;
    if (e.touches.length === 2) {
      pinchStartDist.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartZoom.current = zoom;
      touchSwipeStartX.current = null;
      return;
    }
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTime.current < 260) {
        if (zoom > 1) resetZoomPan();
        else setZoom(2.2);
        lastTapTime.current = 0;
        return;
      }
      lastTapTime.current = now;

      if (zoom > 1) {
        touchPanOrigin.current = {
          x: e.touches[0].clientX - pan.x,
          y: e.touches[0].clientY - pan.y,
        };
        touchSwipeStartX.current = null;
      } else {
        touchSwipeStartX.current = e.touches[0].clientX;
        touchPanOrigin.current = null;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isVideo) return;
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextZoom = Math.min(
        3.5,
        Math.max(
          1,
          Number(
            (pinchStartZoom.current * (dist / pinchStartDist.current)).toFixed(2)
          )
        )
      );
      setZoom(nextZoom);
      if (nextZoom <= 1.02) setPan({ x: 0, y: 0 });
      return;
    }
    if (e.touches.length === 1 && zoom > 1 && touchPanOrigin.current) {
      setPan({
        x: e.touches[0].clientX - touchPanOrigin.current.x,
        y: e.touches[0].clientY - touchPanOrigin.current.y,
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isVideo) return;
    pinchStartDist.current = null;
    touchPanOrigin.current = null;
    if (
      touchSwipeStartX.current !== null &&
      zoom === 1 &&
      e.changedTouches[0]
    ) {
      const delta = e.changedTouches[0].clientX - touchSwipeStartX.current;
      if (delta > 45) stepSlide(-1);
      else if (delta < -45) stepSlide(1);
    }
    touchSwipeStartX.current = null;
  };

  const renderStageMedia = () => {
    if (isVideo) {
      return (
        <div
          data-protected-media="true"
          onContextMenu={(e) => e.preventDefault()}
          className="relative w-full h-full flex items-center justify-center bg-black rounded-2xl overflow-hidden"
        >
          <AutoPlayProductVideo
            src={currentImg.image_url}
            poster={currentImg.poster_url}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-3 left-3 font-display text-xs tracking-[0.28em] uppercase text-white/35"
          >
            {BRAND_CONFIG.name}
          </span>
        </div>
      );
    }

    return (
      <div
        className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        <FlexImage
          src={currentImg?.image_url || ""}
          alt={liveProduct.name}
          width={currentImg?.width}
          height={currentImg?.height}
          orientation={currentImg?.orientation}
          mode="viewer"
          priority
        />
      </div>
    );
  };

  return (
    <div
      onContextMenu={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "IMG" || t.tagName === "VIDEO") e.preventDefault();
      }}
      className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-5 sm:py-8"
    >
      {/* Top Back Action + Breadcrumbs (Amazon-style quick back) */}
      <div className="flex items-center gap-3 pb-4 border-b border-[#B79555]/20">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else if (category) router.push(`/category/${category.slug}`);
            else router.push("/catalogue");
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#B79555]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center flex-wrap gap-1.5 text-xs text-[#8A6D3B] min-w-0"
        >
          <Link href="/" className="hover:text-[#641E2B]">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <Link href="/catalogue" className="hover:text-[#641E2B]">
            Catalogue
          </Link>
          {category && (
            <>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <Link
                href={`/category/${category.slug}`}
                className="hover:text-[#641E2B]"
              >
                {category.name}
              </Link>
            </>
          )}
          {subcategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <Link
                href={`/category/${category?.slug || ""}?sub=${subcategory.slug}`}
                className="hover:text-[#641E2B] hidden sm:inline"
              >
                {subcategory.name}
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Mobile Product Header Above Gallery (Amazon-inspired clean title flow) */}
      <div className="mt-4 lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {category && (
              <Link
                href={`/category/${category.slug}`}
                className="text-xs font-medium text-[#641E2B] hover:underline"
              >
                Explore {category.name}
              </Link>
            )}
            <span className="text-[#B79555]">·</span>
            <span className="text-xs text-[#8A6D3B]">
              {liveProduct.gender === "Both"
                ? "Ladies & Gents"
                : liveProduct.gender}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#8A6D3B]">
            {liveProduct.design_code}
          </span>
        </div>
        <h1 className="mt-1.5 font-display text-xl sm:text-2xl font-semibold text-[#282522] leading-snug">
          {liveProduct.name}
        </h1>
      </div>

      {/* Main Amazon / CaratLane Two-Column Product Showcase */}
      <div className="mt-4 lg:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Left: Sticky Media Gallery (Vertical Thumbs on Desktop + Full Stage) */}
        <div className="lg:col-span-7 lg:sticky lg:top-28 flex flex-col md:flex-row gap-3.5">
          {/* Desktop Vertical Thumbnail Rail */}
          {images.length > 1 && (
            <div className="hidden md:flex flex-col gap-2.5 w-[76px] shrink-0 max-h-[540px] overflow-y-auto no-scrollbar py-0.5">
              {images.map((item, idx) => {
                const thumbIsVideo = item.media_type === "video";
                const active = idx === imgIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => {
                      setImgIndex(idx);
                      resetZoomPan();
                    }}
                    onClick={() => {
                      setImgIndex(idx);
                      resetZoomPan();
                    }}
                    className={`relative h-[72px] w-[72px] shrink-0 rounded-xl overflow-hidden border-2 bg-white transition-all ${
                      active
                        ? "border-[#641E2B] shadow-md ring-2 ring-[#641E2B]/15"
                        : "border-[#B79555]/25 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <FlexImage
                      src={
                        thumbIsVideo
                          ? item.poster_url || item.thumbnail_url
                          : item.image_url
                      }
                      alt={`${liveProduct.name} angle ${idx + 1}`}
                      width={item.width}
                      height={item.height}
                      mode="thumb"
                      watermark={false}
                    />
                    {thumbIsVideo && (
                      <span className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 text-white">
                        <Play className="w-5 h-5 fill-current drop-shadow" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Primary Showcase Stage */}
          <div className="flex-1 flex flex-col gap-3">
            <div
              onMouseDown={(e) => {
                if (isVideo || zoom <= 1) return;
                setDragging(true);
                setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
              }}
              onMouseMove={(e) => {
                if (!dragging || isVideo) return;
                setPan({
                  x: e.clientX - dragOrigin.x,
                  y: e.clientY - dragOrigin.y,
                });
              }}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onClick={() => {
                if (!isVideo && zoom === 1) {
                  setFullscreenGallery(true);
                }
              }}
              className={`relative aspect-square w-full max-w-[580px] mx-auto overflow-hidden rounded-2xl sm:rounded-3xl bg-white border border-[#B79555]/30 shadow-[0_6px_26px_rgba(40,37,34,0.06)] flex items-center justify-center select-none touch-pan-y ${
                isVideo
                  ? ""
                  : zoom > 1
                  ? "cursor-grab active:cursor-grabbing touch-none"
                  : "cursor-zoom-in"
              }`}
            >
              {renderStageMedia()}

              {/* Top Right Subtle Full-View Pill (No left/right arrows obstructing the image!) */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-3 right-3 z-10 pointer-events-none"
              >
                <button
                  type="button"
                  onClick={() => {
                    resetZoomPan();
                    setFullscreenGallery(true);
                  }}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-xs border border-[#B79555]/35 px-2.5 py-1 text-[11px] font-medium text-[#641E2B] shadow-xs hover:bg-[#641E2B] hover:text-white transition-colors"
                >
                  <Expand className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Full View</span>
                </button>
              </div>

              {/* Zoom Toolbar */}
              {!isVideo && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full bg-[#282522]/80 backdrop-blur-md px-2.5 py-1 text-white shadow"
                >
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => {
                      const next = Math.max(1, Number((zoom - 0.5).toFixed(1)));
                      setZoom(next);
                      if (next === 1) setPan({ x: 0, y: 0 });
                    }}
                    className="p-1 hover:text-[#DFCA9F]"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-medium px-1 min-w-[34px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      setZoom((z) =>
                        Math.min(3.5, Number((z + 0.5).toFixed(1)))
                      )
                    }
                    className="p-1 hover:text-[#DFCA9F]"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      aria-label="Reset zoom"
                      onClick={resetZoomPan}
                      className="p-1 hover:text-[#DFCA9F]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Amazon-Style Swipe Pagination Dots Below Image */}
            {images.length > 1 && (
              <div className="flex items-center justify-center gap-2 py-1">
                {images.map((item, idx) => {
                  const active = idx === imgIndex;
                  const dotIsVideo = item.media_type === "video";
                  if (dotIsVideo) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`View video ${idx + 1}`}
                        onClick={() => {
                          setImgIndex(idx);
                          resetZoomPan();
                        }}
                        className={`inline-flex items-center justify-center rounded-full transition-all ${
                          active
                            ? "h-5 px-2 bg-[#641E2B] text-[#FAF8F3]"
                            : "h-4 px-1.5 bg-[#B79555]/30 text-[#641E2B] hover:bg-[#B79555]/50"
                        }`}
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`View photo ${idx + 1}`}
                      onClick={() => {
                        setImgIndex(idx);
                        resetZoomPan();
                      }}
                      className={`rounded-full transition-all duration-200 ${
                        active
                          ? "h-2.5 w-2.5 bg-[#641E2B] scale-110"
                          : "h-2 w-2 bg-[#B79555]/45 hover:bg-[#B79555]"
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Mobile Horizontal Thumbnail Strip */}
            {images.length > 1 && (
              <div className="flex md:hidden gap-2.5 overflow-x-auto pb-1 justify-start">
                {images.map((item, idx) => {
                  const thumbIsVideo = item.media_type === "video";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setImgIndex(idx);
                        resetZoomPan();
                      }}
                      className={`relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border-2 bg-white transition-all ${
                        idx === imgIndex
                          ? "border-[#641E2B] shadow-md"
                          : "border-[#B79555]/25 opacity-75"
                      }`}
                    >
                      <FlexImage
                        src={
                          thumbIsVideo
                            ? item.poster_url || item.thumbnail_url
                            : item.image_url
                        }
                        alt={`${liveProduct.name} angle ${idx + 1}`}
                        width={item.width}
                        height={item.height}
                        mode="thumb"
                        watermark={false}
                      />
                      {thumbIsVideo && (
                        <span className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 text-white">
                          <Play className="w-4 h-4 fill-current" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Structured Amazon-Style Jewellery Details (Zero Pricing/Cart) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="hidden lg:block">
            <div className="flex flex-wrap items-center gap-2">
              {category && (
                <Link
                  href={`/category/${category.slug}`}
                  className="rounded-full bg-[#641E2B] px-3 py-1 text-[11px] font-medium tracking-wider uppercase text-[#FAF8F3] hover:bg-[#4A141F]"
                >
                  {category.name}
                </Link>
              )}
              <span className="rounded-full border border-[#B79555]/45 bg-white px-3 py-1 text-[11px] font-medium text-[#641E2B]">
                {liveProduct.gender === "Both"
                  ? "Ladies & Gents"
                  : liveProduct.gender}
              </span>
              {liveProduct.is_featured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F3] border border-[#B79555]/40 px-2.5 py-1 text-[11px] font-medium text-[#8A6D3B]">
                  <Sparkles className="w-3 h-3 text-[#B79555]" />
                  Featured
                </span>
              )}
            </div>

            <h1 className="mt-3.5 font-display text-2xl sm:text-3xl lg:text-[34px] font-semibold text-[#282522] leading-snug">
              {liveProduct.name}
            </h1>

            <p className="mt-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#8A6D3B]">
              Design Code: {liveProduct.design_code}
            </p>
          </div>

          {liveProduct.description && (
            <p className="text-sm sm:text-base text-[#282522]/80 leading-relaxed">
              {liveProduct.description}
            </p>
          )}

          {/* Quick Spec Highlight Pills (Amazon-style at-a-glance specs) */}
          {(liveProduct.purity ||
            liveProduct.weight_grams ||
            liveProduct.metal_color) && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white border border-[#B79555]/25 p-3 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#8A6D3B]">
                  Purity
                </div>
                <div className="mt-1 text-xs sm:text-sm font-semibold text-[#641E2B]">
                  {liveProduct.purity || "BIS Hallmarked"}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#B79555]/25 p-3 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#8A6D3B]">
                  Approx. Weight
                </div>
                <div className="mt-1 text-xs sm:text-sm font-semibold text-[#282522]">
                  {liveProduct.weight_grams || "Standard"}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#B79555]/25 p-3 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#8A6D3B]">
                  Metal Finish
                </div>
                <div className="mt-1 text-xs sm:text-sm font-semibold text-[#282522]">
                  {liveProduct.metal_color || "Fine Gold"}
                </div>
              </div>
            </div>
          )}

          {/* Primary Wishlist & Category Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => toggleFavourite(liveProduct.id)}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl border py-3.5 px-5 text-sm font-medium transition-all shadow-sm ${
                isFavourite
                  ? "bg-[#641E2B] border-[#641E2B] text-white"
                  : "bg-white border-[#641E2B]/35 text-[#641E2B] hover:bg-[#641E2B] hover:text-white"
              }`}
            >
              <Heart
                className={`w-4 h-4 ${isFavourite ? "fill-current" : ""}`}
              />
              {isFavourite ? "Saved in Your Wishlist" : "Save to Wishlist"}
            </button>
            <p className="text-[11px] text-center text-[#8A6D3B]">
              Saved privately on your device for 7 days · No login required
            </p>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEdit(liveProduct)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#282522] text-[#FAF8F3] py-3 text-xs font-medium uppercase tracking-wider hover:bg-[#641E2B] transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Admin: Edit Design Details
              </button>
            )}
          </div>

          {/* Detailed Specifications Table */}
          <div className="rounded-2xl bg-white border border-[#B79555]/25 overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF8F3] border-b border-[#B79555]/20 text-xs font-semibold uppercase tracking-[0.16em] text-[#641E2B]">
              Jewellery Specifications
            </div>
            <dl className="divide-y divide-[#FAF8F3] px-4 text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#282522]/60">Primary Category</dt>
                <dd className="font-medium text-[#282522]">
                  {category?.name || "Pending Review"}
                </dd>
              </div>
              {subcategory && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#282522]/60">Subcategory</dt>
                  <dd className="font-medium text-[#282522]">
                    {subcategory.name}
                  </dd>
                </div>
              )}
              {productType && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#282522]/60">Style Type</dt>
                  <dd className="font-medium text-[#282522]">
                    {productType.name}
                  </dd>
                </div>
              )}
              {liveProduct.purity && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#282522]/60">Gold Purity</dt>
                  <dd className="font-medium text-[#641E2B]">
                    {liveProduct.purity}
                  </dd>
                </div>
              )}
              {liveProduct.weight_grams && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#282522]/60">Approx. Weight</dt>
                  <dd className="font-medium text-[#282522]">
                    {liveProduct.weight_grams}
                  </dd>
                </div>
              )}
              {liveProduct.metal_color && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#282522]/60">Metal Finish</dt>
                  <dd className="font-medium text-[#282522]">
                    {liveProduct.metal_color}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#282522]/60">Designed For</dt>
                <dd className="font-medium text-[#282522]">
                  {liveProduct.gender === "Both"
                    ? "Ladies & Gents"
                    : liveProduct.gender}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#282522]/60">Reference Code</dt>
                <dd className="font-medium text-[#282522]">
                  {liveProduct.design_code}
                </dd>
              </div>
            </dl>
          </div>

          {/* Craftsmanship Assurance Strip (Visual Catalogue Pillars) */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#B79555]/25 bg-white p-3.5 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-[#641E2B]" />
              <span className="text-[11px] font-medium text-[#282522]">
                BIS Purity Craft
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5 border-x border-[#FAF8F3]">
              <Gem className="w-5 h-5 text-[#B79555]" />
              <span className="text-[11px] font-medium text-[#282522]">
                Handcrafted Finish
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Award className="w-5 h-5 text-[#641E2B]" />
              <span className="text-[11px] font-medium text-[#282522]">
                Store Showcase
              </span>
            </div>
          </div>

          {category && (
            <Link
              href={`/category/${category.slug}`}
              className="block text-center rounded-2xl border border-[#B79555]/35 bg-[#FAF8F3] py-3 text-xs font-medium uppercase tracking-wider text-[#641E2B] hover:bg-white transition-colors"
            >
              Explore All {category.name} →
            </Link>
          )}
        </div>
      </div>

      {/* Similar Jewellery Designs Section */}
      {relatedProducts.length > 0 && (
        <section className="mt-12 sm:mt-16 pt-8 border-t border-[#B79555]/25">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#8A6D3B] font-semibold">
                Matching Style &amp; Category
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
                Similar {category?.name || "Jewellery"} Designs
              </h2>
            </div>
            {category && (
              <Link
                href={`/category/${category.slug}`}
                className="text-xs sm:text-sm font-medium text-[#641E2B] hover:text-[#B79555] shrink-0"
              >
                View All →
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Designs */}
      {recentlyViewed.length > 0 && (
        <section className="mt-12 pt-8 border-t border-[#B79555]/20">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#282522] mb-4">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {recentlyViewed.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Swipeable + Pinch-Zoom Gallery Lightbox */}
      {fullscreenGallery && (
        <div
          onClick={() => {
            setFullscreenGallery(false);
            resetZoomPan();
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-[80] bg-black/95 flex flex-col justify-between p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between text-[#FAF8F3]"
          >
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-medium truncate">
                {liveProduct.name}
              </p>
              <p className="text-[11px] text-[#DFCA9F]">
                {imgIndex + 1} of {images.length} · Swipe or pinch to zoom
              </p>
            </div>
            <button
              type="button"
              aria-label="Close fullscreen gallery"
              onClick={() => {
                setFullscreenGallery(false);
                resetZoomPan();
              }}
              className="h-10 w-10 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseDown={(e) => {
              if (isVideo || zoom <= 1) return;
              setDragging(true);
              setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
              if (!dragging || isVideo) return;
              setPan({
                x: e.clientX - dragOrigin.x,
                y: e.clientY - dragOrigin.y,
              });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
            className="relative flex-1 my-3 rounded-2xl bg-white/5 overflow-hidden flex items-center justify-center select-none touch-none"
          >
            {renderStageMedia()}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous"
                  onClick={() => stepSlide(-1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-white/85 text-[#641E2B] flex items-center justify-center shadow-lg"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next"
                  onClick={() => stepSlide(1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-white/85 text-[#641E2B] flex items-center justify-center shadow-lg"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {!isVideo && (
              <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-full bg-black/75 px-3 py-1.5 text-white">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(1, Number((zoom - 0.5).toFixed(1)));
                    setZoom(next);
                    if (next === 1) setPan({ x: 0, y: 0 });
                  }}
                  className="p-1"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs px-1.5">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) =>
                      Math.min(3.5, Number((z + 0.5).toFixed(1)))
                    )
                  }
                  className="p-1"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {zoom > 1 && (
                  <button type="button" onClick={resetZoomPan} className="p-1">
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex justify-center gap-2 overflow-x-auto pb-1"
          >
            {images.map((item, idx) => {
              const thumbIsVideo = item.media_type === "video";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setImgIndex(idx);
                    resetZoomPan();
                  }}
                  className={`relative h-14 w-14 shrink-0 rounded-xl overflow-hidden border-2 bg-white ${
                    idx === imgIndex
                      ? "border-[#DFCA9F]"
                      : "border-white/25 opacity-60 hover:opacity-100"
                  }`}
                >
                  <FlexImage
                    src={
                      thumbIsVideo
                        ? item.poster_url || item.thumbnail_url
                        : item.image_url
                    }
                    alt=""
                    mode="thumb"
                    watermark={false}
                  />
                  {thumbIsVideo && (
                    <span className="absolute inset-0 z-10 flex items-center justify-center bg-black/35 text-white">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
