"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Pencil,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";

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

  useEffect(() => {
    setImgIndex(activeImageIndex);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [activeProduct, activeImageIndex]);

  useEffect(() => {
    if (!activeProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeProductViewer();
      if (e.key === "ArrowRight") {
        setImgIndex((i) =>
          activeProduct.images.length ? (i + 1) % activeProduct.images.length : 0
        );
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
      if (e.key === "ArrowLeft") {
        setImgIndex((i) =>
          activeProduct.images.length
            ? (i - 1 + activeProduct.images.length) % activeProduct.images.length
            : 0
        );
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeProduct, closeProductViewer]);

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    return snapshot.products
      .filter(
        (p) =>
          p.id !== activeProduct.id &&
          p.is_active &&
          (p.category_id === activeProduct.category_id ||
            p.gender === activeProduct.gender)
      )
      .slice(0, 4);
  }, [activeProduct, snapshot.products]);

  if (!activeProduct) return null;

  const images = activeProduct.images;
  const currentImg = images[imgIndex] || images[0];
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeProduct.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-5"
      onClick={closeProductViewer}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-2xl sm:rounded-3xl bg-[#FAF8F3] border border-[#B79555]/40 shadow-2xl"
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
          {/* Left: High-Quality Zoomable Image Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              onMouseDown={(e) => {
                if (zoom <= 1) return;
                setDragging(true);
                setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
              }}
              onMouseMove={(e) => {
                if (!dragging) return;
                setPan({
                  x: e.clientX - dragOrigin.x,
                  y: e.clientY - dragOrigin.y,
                });
              }}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
              className={`relative h-[300px] sm:h-[420px] lg:h-[460px] w-full overflow-hidden rounded-2xl bg-white border border-[#B79555]/25 flex items-center justify-center select-none ${
                zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
              }`}
              onClick={() => {
                if (zoom === 1) setZoom(2);
              }}
            >
              <div
                className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out p-4"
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
                />
              </div>

              {/* Prev/Next Image Controls */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImgIndex(
                        (i) => (i - 1 + images.length) % images.length
                      );
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/90 text-[#641E2B] shadow flex items-center justify-center hover:bg-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImgIndex((i) => (i + 1) % images.length);
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/90 text-[#641E2B] shadow flex items-center justify-center hover:bg-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Floating Zoom Controls */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-[#282522]/80 backdrop-blur-md px-2.5 py-1 text-white"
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
                    setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))
                  }
                  className="p-1 hover:text-[#DFCA9F]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    aria-label="Reset zoom"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="p-1 hover:text-[#DFCA9F]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Multiple Image Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setImgIndex(idx);
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className={`relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border-2 bg-white transition-all ${
                      idx === imgIndex
                        ? "border-[#641E2B] shadow-md"
                        : "border-[#B79555]/25 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <FlexImage
                      src={img.image_url}
                      alt={`${activeProduct.name} view ${idx + 1}`}
                      width={img.width}
                      height={img.height}
                      mode="thumb"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Jewellery Details (No Pricing, Pure Design Exploration) */}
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

            {/* Action Buttons: Device Wishlist (7-day token, no login) + Category + Admin Edit */}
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

        {/* Related Jewellery Suggestions */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-[#B79555]/20 bg-white/80 px-4 sm:px-6 lg:px-8 py-5">
            <h3 className="font-display text-lg font-medium text-[#282522]">
              Similar Jewellery Designs
            </h3>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedProducts.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => openProductViewer(rel, 0)}
                  className="group text-left rounded-xl border border-[#B79555]/20 bg-white overflow-hidden hover:border-[#641E2B]/50 transition-all"
                >
                  <div className="aspect-square w-full overflow-hidden">
                    <FlexImage
                      src={rel.images[0]?.image_url || ""}
                      alt={rel.name}
                      width={rel.images[0]?.width}
                      height={rel.images[0]?.height}
                      mode="card"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-medium text-[#282522] truncate group-hover:text-[#641E2B]">
                      {rel.name}
                    </p>
                    <p className="text-[10px] text-[#8A6D3B]">
                      {rel.design_code}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
