"use client";

import React, { useEffect, useRef, useState } from "react";
import { BRAND_CONFIG } from "@/config/brand";
import type { ImageOrientation } from "@/lib/types";

interface FlexImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  orientation?: ImageOrientation;
  mode?: "card" | "masonry" | "banner" | "thumb" | "viewer";
  focalPoint?: string;
  priority?: boolean;
  watermark?: boolean;
  className?: string;
}

/**
 * Flexible Jewellery Image Renderer
 * - Handles already-cached SSR images immediately via imgRef.complete.
 * - Adapts framing to portrait, landscape, and square assets without distortion.
 * - Applies anti-save, anti-drag, anti-callout protection + subtle brand watermark.
 */
export function FlexImage({
  src,
  alt,
  width,
  height,
  orientation: propOrientation,
  mode = "card",
  focalPoint = "center",
  priority = false,
  watermark = true,
  className = "",
}: FlexImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number }>({
    w: width || 0,
    h: height || 0,
  });

  useEffect(() => {
    setErrored(false);
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0) {
        setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
        setLoaded(true);
      }
    } else {
      setLoaded(false);
    }
  }, [src]);

  const effW = naturalDims.w || width || 1;
  const effH = naturalDims.h || height || 1;
  const ratio = effW / effH;

  const orientation: ImageOrientation =
    propOrientation ??
    (ratio > 1.12 ? "landscape" : ratio < 0.88 ? "portrait" : "square");

  const isSmallStudioAsset =
    (naturalDims.w > 0 && naturalDims.w <= 320 && naturalDims.h <= 320) ||
    (width !== undefined && width <= 320 && height !== undefined && height <= 320);

  const focalClass =
    focalPoint === "top"
      ? "object-top"
      : focalPoint === "bottom"
      ? "object-bottom"
      : orientation === "portrait"
      ? "object-[50%_22%]"
      : "object-center";

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth && img.naturalHeight) {
      setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
    }
    setLoaded(true);
  };

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
  };

  const WatermarkOverlay =
    watermark && mode !== "thumb" && mode !== "banner" ? (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-[2] flex items-center justify-center overflow-hidden"
      >
        <span
          className={`font-display font-semibold uppercase tracking-[0.35em] text-[#641E2B]/[0.10] -rotate-18 whitespace-nowrap ${
            mode === "viewer" ? "text-xl sm:text-3xl" : "text-[11px] sm:text-xs"
          }`}
        >
          {BRAND_CONFIG.name}
        </span>
      </div>
    ) : null;

  if (errored || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F4EFE4] text-[#8A6D3B] ${className}`}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 64 64"
          fill="none"
          className="opacity-50"
        >
          <path
            d="M32 8L54 26L32 56L10 26L32 8Z"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <span className="mt-2 text-[11px] tracking-wider uppercase opacity-70">
          Design Preview
        </span>
      </div>
    );
  }

  if (mode === "banner") {
    const useFramedSpotlight = orientation === "portrait" || effW < 500;
    return (
      <div
        data-protected-media="true"
        onContextMenu={blockAction}
        onDragStart={blockAction}
        className={`protected-media relative w-full h-full overflow-hidden bg-[#281619] ${className}`}
      >
        {!loaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-[#3A1B22] via-[#4C232D] to-[#3A1B22]" />
        )}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="protected-media pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#241015]/80 via-[#241015]/35 to-transparent" />
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={handleLoad}
          onError={() => setErrored(true)}
          onContextMenu={blockAction}
          onDragStart={blockAction}
          className={`protected-media relative z-[1] w-full h-full ${
            useFramedSpotlight
              ? "object-contain object-center md:object-right p-3 sm:p-6"
              : `object-cover ${focalClass}`
          }`}
        />
        {/* Transparent anti-save shield */}
        <div
          aria-hidden="true"
          onContextMenu={blockAction}
          className="absolute inset-0 z-[2]"
        />
      </div>
    );
  }

  if (mode === "viewer") {
    return (
      <div
        data-protected-media="true"
        onContextMenu={blockAction}
        onDragStart={blockAction}
        className={`protected-media relative w-full h-full flex items-center justify-center ${className}`}
      >
        {!loaded && (
          <div className="absolute inset-0 animate-pulse bg-[#F4EFE4] rounded-xl" />
        )}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          decoding="async"
          onLoad={handleLoad}
          onError={() => setErrored(true)}
          onContextMenu={blockAction}
          onDragStart={blockAction}
          className="protected-media relative z-[1] max-w-full max-h-full w-auto h-auto object-contain"
        />
        {WatermarkOverlay}
      </div>
    );
  }

  if (mode === "masonry") {
    return (
      <div
        data-protected-media="true"
        onContextMenu={blockAction}
        onDragStart={blockAction}
        className={`protected-media relative w-full overflow-hidden bg-white ${className}`}
        style={{
          aspectRatio: `${Math.max(0.68, Math.min(1.45, ratio))}`,
        }}
      >
        {!loaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F4EFE4] to-[#FAF8F3]" />
        )}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={handleLoad}
          onError={() => setErrored(true)}
          onContextMenu={blockAction}
          onDragStart={blockAction}
          className={`protected-media relative z-[1] w-full h-full transition-transform duration-500 ${
            isSmallStudioAsset
              ? "object-contain p-3 bg-white group-hover:scale-105"
              : `object-cover ${focalClass} group-hover:scale-105`
          }`}
        />
        {WatermarkOverlay}
        <div
          aria-hidden="true"
          onContextMenu={blockAction}
          className="absolute inset-0 z-[3]"
        />
      </div>
    );
  }

  // Default: "card" or "thumb"
  return (
    <div
      data-protected-media="true"
      onContextMenu={blockAction}
      onDragStart={blockAction}
      className={`protected-media relative w-full h-full overflow-hidden ${
        isSmallStudioAsset ? "bg-white" : "bg-[#F6F1E7]"
      } ${className}`}
    >
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F2EBD9] via-[#FAF8F3] to-[#EFE6D5]" />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onLoad={handleLoad}
        onError={() => setErrored(true)}
        onContextMenu={blockAction}
        onDragStart={blockAction}
        className={`protected-media relative z-[1] w-full h-full transition-transform duration-500 ease-out ${
          isSmallStudioAsset || mode === "thumb"
            ? "object-contain p-2.5 sm:p-3.5 group-hover:scale-105"
            : `object-cover ${focalClass} group-hover:scale-105`
        }`}
      />
      {WatermarkOverlay}
      <div
        aria-hidden="true"
        onContextMenu={blockAction}
        className="absolute inset-0 z-[3]"
      />
    </div>
  );
}
