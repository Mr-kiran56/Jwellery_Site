import React from "react";
import { BRAND_CONFIG } from "@/config/brand";

export function BrandLogo({
  size = "md",
  theme = "dark",
  showSubtitle = true,
  stacked = false,
}: {
  size?: "sm" | "md" | "lg" | "splash";
  theme?: "dark" | "light";
  showSubtitle?: boolean;
  stacked?: boolean;
}) {
  const iconBoxClasses = {
    sm: "w-7 h-7 sm:w-8 sm:h-8",
    md: "w-8 h-8 sm:w-10 sm:h-10",
    lg: "w-11 h-11 sm:w-12 sm:h-12",
    splash: "w-20 h-20 sm:w-24 sm:h-24",
  };
  const textSizes = {
    sm: "text-sm sm:text-base tracking-[0.13em]",
    md: "text-[15px] min-[400px]:text-[17px] sm:text-xl md:text-2xl tracking-[0.12em] sm:tracking-[0.16em]",
    lg: "text-xl sm:text-3xl tracking-[0.16em]",
    splash:
      "text-[26px] min-[400px]:text-[32px] sm:text-5xl tracking-[0.18em] sm:tracking-[0.22em] pl-[0.18em] sm:pl-[0.22em]",
  };
  const subTextSizes = {
    sm: "text-[6.5px] sm:text-[7.5px] tracking-[0.18em]",
    md: "text-[7px] min-[400px]:text-[7.5px] sm:text-[9px] tracking-[0.2em] sm:tracking-[0.26em]",
    lg: "text-[8.5px] sm:text-[10px] tracking-[0.26em]",
    splash:
      "text-[10px] sm:text-xs tracking-[0.28em] sm:tracking-[0.32em] pl-[0.28em] sm:pl-[0.32em]",
  };

  const primaryText = theme === "light" ? "text-[#FAF8F3]" : "text-[#641E2B]";
  const subText = theme === "light" ? "text-[#DFCA9F]" : "text-[#8A6D3B]";
  const lineColor = theme === "light" ? "bg-[#DFCA9F]/85" : "bg-[#B79555]/85";
  const strokeColor = theme === "light" ? "#DFCA9F" : "#B79555";

  return (
    <div
      className={`inline-flex items-center select-none ${
        stacked ? "flex-col text-center gap-4 sm:gap-5" : "gap-2 sm:gap-3"
      }`}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 ${iconBoxClasses[size]}`}
      >
        {/* Top 4-point star sparkle */}
        <path
          d="M32 1.5L33.2 4.8L36.5 6L33.2 7.2L32 10.5L30.8 7.2L27.5 6L30.8 4.8Z"
          fill={strokeColor}
        />
        {/* Outer faceted diamond frame */}
        <path
          d="M32 9L55 22.5L32 57.5L9 22.5L32 9Z"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Sculpted crown & pavilion facet wings */}
        <path
          d="M25.5 12.8L16.2 22.5L32 56.5M38.5 12.8L47.8 22.5L32 56.5"
          stroke={strokeColor}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M9 22.5H16.2M47.8 22.5H55M25.5 13.8L21.5 22.5L32 50M38.5 13.8L42.5 22.5L32 50"
          stroke={strokeColor}
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
        {/* Bespoke Serif 'S' Monogram */}
        <path
          d="M36 18.8C35.7 17.3 34.4 16.5 32.3 16.5C30.1 16.5 28.6 17.6 28.6 19.3C28.6 21.1 30 22 32.5 22.9C35.1 23.8 36.8 24.9 36.8 27.3C36.8 29.7 34.8 31.3 31.9 31.3C29.6 31.3 28.1 30.5 27.4 29.6L27.6 27.4H28.2C28.8 29.2 30.1 30.2 32 30.2C33.8 30.2 34.9 29.2 34.9 27.7C34.9 26 33.6 25.2 31.1 24.3C28.6 23.4 27 22.3 27 19.7C27 17.4 28.9 15.5 32.2 15.5C34 15.5 35.5 16 36.3 16.6L36.5 18.8H36Z"
          fill={strokeColor}
        />
      </svg>

      <div className="inline-flex flex-col items-stretch leading-none">
        <span
          className={`font-display font-semibold uppercase whitespace-nowrap ${textSizes[size]} ${primaryText}`}
        >
          {BRAND_CONFIG.name}
        </span>
        {showSubtitle && (
          <div
            className={`flex items-center w-full ${
              size === "splash"
                ? "mt-2.5 sm:mt-3.5 gap-2.5 sm:gap-3.5"
                : "mt-1 sm:mt-1.5 gap-1.5 sm:gap-2"
            }`}
          >
            <span className={`h-[1px] flex-1 ${lineColor}`} />
            <span
              className={`font-medium uppercase whitespace-nowrap ${subTextSizes[size]} ${subText}`}
            >
              {BRAND_CONFIG.subtitle}
            </span>
            <span className={`h-[1px] flex-1 ${lineColor}`} />
          </div>
        )}
      </div>
    </div>
  );
}
