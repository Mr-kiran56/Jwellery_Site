"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  Pencil,
  Play,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import type { Product } from "@/lib/types";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";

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
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

export function ProductViewerModal() {
  const {
    snapshot,
    isAdmin,
    activeProduct,
    activeImageIndex,
    openProductViewer,
    closeProductViewer,
    openAdminEdit,
    favouriteIds,
    toggleFavourite,
  } = useCatalogue();

  const [imgIndex, setImgIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [fullscreenGallery, setFullscreenGallery] = useState(false);

  // Touch gesture state (swipe + pinch-zoom + single-finger pan)
  const touchSwipeStartX = useRef<number | null>(null);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartZoom = useRef<number>(1);
  const touchPanOrigin = useRef<{ x: number; y: number } | null>(null);
  const lastTapTime = useRef<number>(0);

  useEffect(() => {
    setImgIndex(activeImageIndex);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFullscreenGallery(false);
  }, [activeProduct, activeImageIndex]);

  const resetZoomPan = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (!activeProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (fullscreenGallery) {
          setFullscreenGallery(false);
          resetZoomPan();
        } else {
          closeProductViewer();
        }
      }
      if (e.key === "ArrowRight") {
        setImgIndex((i) =>
          activeProduct.images.length ? (i + 1) % activeProduct.images.length : 0
        );
        resetZoomPan();
      }
      if (e.key === "ArrowLeft") {
        setImgIndex((i) =>
          activeProduct.images.length
            ? (i - 1 + activeProduct.images.length) % activeProduct.images.length
            : 0
        );
        resetZoomPan();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeProduct, fullscreenGallery, closeProductViewer]);

  // Smart similarity scoring: prioritize same category + same style/type + shared motifs
  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    const activeTokens = extractTokens(activeProduct);
    const activeCatId = activeProduct.category_id;

    const candidates = snapshot.products.filter(
      (p) =>
        p.id !== activeProduct.id &&
        p.is_active &&
        !p.is_unclassified &&
        p.images.length > 0
    );

    const scored = candidates.map((p) => {
      let score = 0;
      if (activeCatId && p.category_id === activeCatId) score += 120;
      if (
        activeProduct.product_type_id &&
        p.product_type_id === activeProduct.product_type_id
      ) {
        score += 60;
      }
      if (
        activeProduct.subcategory_id &&
        p.subcategory_id === activeProduct.subcategory_id
      ) {
        score += 40;
      }
      if (p.gender === activeProduct.gender) score += 10;

      const pTokens = extractTokens(p);
      let overlap = 0;
      for (const tok of activeTokens) {
        if (pTokens.has(tok)) overlap++;
      }
      score += overlap * 18;

      return { product: p, score };
    });

    // Prefer same category first if available; only fall back across categories if <4 exist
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
  }, [activeProduct, snapshot.products]);

  if (!activeProduct) return null;

  const images = activeProduct.images;
  const currentImg = images[imgIndex] || images[0];
  const isVideo = currentImg?.media_type === "video";
  const category = snapshot.categories.find(
    (c) => c.id === activeProduct.category_id
  );
  const subcategory = snapshot.subcategories.find(
    (s) => s.id === activeProduct.subcategory_id
  );
  const productType = snapshot.product_types.find(
    (t) => t.id === activeProduct.product_type_id
  );
  const isFavourite = favouriteIds.includes(activeProduct.id);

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
        // Double tap toggles zoom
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
        Math.max(1, Number((pinchStartZoom.current * (dist / pinchStartDist.current)).toFixed(2)))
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
    if (touchSwipeStartX.current !== null && zoom === 1 && e.changedTouches[0]) {
      const delta = e.changedTouches[0].clientX - touchSwipeStartX.current;
      if (delta > 45) stepSlide(-1);
      else if (delta < -45) stepSlide(1);
    }
    touchSwipeStartX.current = null;
  };

  const renderStageMedia = (inLightbox: boolean) => {
    if (isVideo) {
      return (
        <div
          data-protected-media="true"
          onContextMenu={(e) => e.preventDefault()}
          className="relative w-full h-full flex items-center justify-center bg-black/95 rounded-xl overflow-hidden"
        >
          <video
            key={currentImg.image_url}
            src={currentImg.image_url}
            poster={currentImg.poster_url || undefined}
            controls
            playsInline
            controlsList="nodownload noplaybackrate"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            className="protected-media max-w-full max-h-full w-auto h-full object-contain"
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
          alt={activeProduct.name}
          width={currentImg?.width}
          height={currentImg?.height}
          orientation={currentImg?.orientation}
          mode="viewer"
          watermark={!inLightbox || true}
        />
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeProduct.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-5"
      onClick={closeProductViewer}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="relative w-full max-w-5xl max-h-[95vh] overflow-y-auto rounded-2xl sm:rounded-3xl bg-[#FAF8F3] border border-[#B79555]/40 shadow-2xl"
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3 border-b border-[#B79555]/20">
          <div className="flex items-center gap-1.5 text-xs text-[#8A6D3B] truncate">
            <span>{category?.name || "Unclassified"}</span>
            {subcategory && (
              <>
                <span>/</span>
                <span>{subcategory.name}</span>
              </>
            )}
            {productType && (
              <>
                <span>/</span>
                <span className="hidden sm:inline">{productType.name}</span>
              </>
            )}
          </div>
          <button
            type="button"
            aria-label="Close product viewer"
            onClick={closeProductViewer}
            className="h-9 w-9 inline-flex items-center justify-center rounded-full bg-[#FAF8F3] text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6 lg:p-8">
          {/* Left: High-Quality Zoomable + Swipeable Image & Video Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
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
              className={`relative aspect-square w-full max-w-[520px] max-h-[420px] sm:max-h-[500px] lg:max-h-[520px] mx-auto overflow-hidden rounded-2xl bg-white border border-[#B79555]/25 flex items-center justify-center select-none touch-pan-y ${
                isVideo
                  ? ""
                  : zoom > 1
                  ? "cursor-grab active:cursor-grabbing touch-none"
                  : "cursor-zoom-in"
              }`}
              onClick={() => {
                if (!isVideo && zoom === 1) {
                  setFullscreenGallery(true);
                }
              }}
            >
              {renderStageMedia(false)}

              {/* Media Counter + Fullscreen Gallery Button */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none"
              >
                <span className="rounded-full bg-[#282522]/75 backdrop-blur-sm px-2.5 py-1 text-[10px] font-medium text-[#FAF8F3]">
                  {imgIndex + 1} / {images.length}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    resetZoomPan();
                    setFullscreenGallery(true);
                  }}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-[#B79555]/35 px-3 py-1 text-[11px] font-medium text-[#641E2B] shadow-sm hover:bg-[#641E2B] hover:text-white transition-colors"
                >
                  <Expand className="w-3.5 h-3.5" />
                  <span>Full Gallery</span>
                </button>
              </div>

              {/* Prev/Next Media Controls */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepSlide(-1);
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/90 text-[#641E2B] shadow flex items-center justify-center hover:bg-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepSlide(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/90 text-[#641E2B] shadow flex items-center justify-center hover:bg-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Floating Zoom Controls (for Images) */}
              {!isVideo && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full bg-[#282522]/85 backdrop-blur-md px-2.5 py-1 text-white"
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
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-medium px-1 min-w-[36px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(1))))
                    }
                    className="p-1 hover:text-[#DFCA9F]"
                  >
                    <ZoomIn className="w-4 h-4" />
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

            <p className="text-[11px] text-center text-[#8A6D3B] sm:hidden">
              Swipe left/right for more angles · Pinch with 2 fingers or tap Full Gallery to zoom
            </p>

            {/* Multiple Image + Video Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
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
                      className={`relative h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 rounded-xl overflow-hidden border-2 bg-white transition-all ${
                        idx === imgIndex
                          ? "border-[#641E2B] shadow-md"
                          : "border-[#B79555]/25 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <FlexImage
                        src={
                          thumbIsVideo
                            ? item.poster_url || item.thumbnail_url
                            : item.image_url
                        }
                        alt={`${activeProduct.name} view ${idx + 1}`}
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
          </div>

          {/* Right: Jewellery Details (Indian Craftsmanship Specs — No Pricing) */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#641E2B] px-3 py-1 text-[11px] font-medium tracking-wider uppercase text-[#FAF8F3]">
                  {category?.name || "Unclassified"}
                </span>
                <span className="rounded-full border border-[#B79555]/45 bg-white px-3 py-1 text-[11px] font-medium text-[#641E2B]">
                  {activeProduct.gender === "Both"
                    ? "Ladies & Gents"
                    : activeProduct.gender}
                </span>
                <span className="text-xs text-[#8A6D3B] font-medium ml-auto">
                  Code: {activeProduct.design_code}
                </span>
              </div>

              <h2 className="mt-4 font-display text-2xl sm:text-3xl font-semibold text-[#282522] leading-snug">
                {activeProduct.name}
              </h2>

              {activeProduct.description && (
                <p className="mt-3 text-sm sm:text-base text-[#282522]/75 leading-relaxed">
                  {activeProduct.description}
                </p>
              )}

              <dl className="mt-6 rounded-2xl bg-white border border-[#B79555]/25 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#282522]/60">Primary Category</dt>
                  <dd className="font-medium text-[#282522]">
                    {category?.name || "Pending Review"}
                  </dd>
                </div>
                {subcategory && (
                  <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                    <dt className="text-[#282522]/60">Subcategory</dt>
                    <dd className="font-medium text-[#282522]">
                      {subcategory.name}
                    </dd>
                  </div>
                )}
                {productType && (
                  <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                    <dt className="text-[#282522]/60">Style Type</dt>
                    <dd className="font-medium text-[#282522]">
                      {productType.name}
                    </dd>
                  </div>
                )}
                {activeProduct.purity && (
                  <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                    <dt className="text-[#282522]/60">Gold Purity</dt>
                    <dd className="font-medium text-[#641E2B]">
                      {activeProduct.purity}
                    </dd>
                  </div>
                )}
                {activeProduct.weight_grams && (
                  <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                    <dt className="text-[#282522]/60">Approx. Weight</dt>
                    <dd className="font-medium text-[#282522]">
                      {activeProduct.weight_grams}
                    </dd>
                  </div>
                )}
                {activeProduct.metal_color && (
                  <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                    <dt className="text-[#282522]/60">Metal Tone</dt>
                    <dd className="font-medium text-[#282522]">
                      {activeProduct.metal_color}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 border-t border-[#FAF8F3] pt-2">
                  <dt className="text-[#282522]/60">Designed For</dt>
                  <dd className="font-medium text-[#282522]">
                    {activeProduct.gender === "Both"
                      ? "Ladies & Gents"
                      : activeProduct.gender}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => toggleFavourite(activeProduct.id)}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-4 text-sm font-medium transition-colors ${
                  isFavourite
                    ? "bg-[#641E2B] border-[#641E2B] text-white"
                    : "bg-white border-[#B79555]/45 text-[#641E2B] hover:bg-[#FAF8F3]"
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${isFavourite ? "fill-current" : ""}`}
                />
                {isFavourite ? "Saved in Your Wishlist" : "Save to Wishlist"}
              </button>
              <p className="text-[11px] text-center text-[#8A6D3B]">
                Saved privately on this device for 7 days · No login required
              </p>

              {category && (
                <Link
                  href={`/category/${category.slug}`}
                  onClick={closeProductViewer}
                  className="text-center rounded-xl border border-[#B79555]/30 bg-white py-2.5 text-xs font-medium uppercase tracking-wider text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
                >
                  Browse More {category.name}
                </Link>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    closeProductViewer();
                    openAdminEdit(activeProduct);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#282522] text-[#FAF8F3] py-2.5 text-xs font-medium uppercase tracking-wider hover:bg-[#641E2B] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Admin: Edit This Design
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Similar Jewellery Designs (Strictly Ranked by Category + Style) */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-[#B79555]/20 bg-white/80 px-4 sm:px-6 lg:px-8 py-5">
            <h3 className="font-display text-lg font-medium text-[#282522]">
              Similar {category?.name || "Jewellery"} Designs
            </h3>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedProducts.map((rel) => {
                const relCover =
                  rel.images.find((m) => m.media_type !== "video") ||
                  rel.images[0];
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => openProductViewer(rel, 0)}
                    className="group text-left rounded-xl border border-[#B79555]/20 bg-white overflow-hidden hover:border-[#641E2B]/50 transition-all"
                  >
                    <div className="aspect-square w-full overflow-hidden">
                      <FlexImage
                        src={relCover?.poster_url || relCover?.image_url || ""}
                        alt={rel.name}
                        width={relCover?.width}
                        height={relCover?.height}
                        mode="card"
                      />
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-medium text-[#282522] truncate group-hover:text-[#641E2B]">
                        {rel.name}
                      </p>
                      <p className="text-[10px] text-[#8A6D3B]">
                        {rel.design_code}
                        {rel.purity ? ` · ${rel.purity}` : ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Swipeable + Pinch-Zoom Gallery Lightbox */}
      {fullscreenGallery && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setFullscreenGallery(false);
            resetZoomPan();
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-[70] bg-black/95 flex flex-col justify-between p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between text-[#FAF8F3]"
          >
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-medium truncate">
                {activeProduct.name}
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
            {renderStageMedia(true)}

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
                <span className="text-xs px-1.5">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(1))))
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

          {/* Bottom Fullscreen Thumbnails */}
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
