import React from "react";
import { BRAND_CONFIG } from "@/config/brand";

export function BrandLogo({
  size = "md",
  theme = "dark",
  showSubtitle = false,
  stacked = false,
}: {
  size?: "sm" | "md" | "lg" | "splash";
  theme?: "dark" | "light";
  showSubtitle?: boolean;
  stacked?: boolean;
}) {
  const iconSizes = {
    sm: 26,
    md: 32,
    lg: 42,
    splash: 64,
  };
  const textSizes = {
    sm: "text-lg tracking-[0.18em]",
    md: "text-xl sm:text-2xl tracking-[0.2em]",
    lg: "text-2xl sm:text-3xl tracking-[0.22em]",
    splash: "text-3xl sm:text-5xl tracking-[0.26em] pl-[0.26em]",
  };

  const primaryText = theme === "light" ? "text-[#FAF8F3]" : "text-[#641E2B]";
  const subText = theme === "light" ? "text-[#DFCA9F]" : "text-[#8A6D3B]";
  const strokeColor = theme === "light" ? "#DFCA9F" : "#B79555";
  const accentColor = theme === "light" ? "#FAF8F3" : "#641E2B";

  return (
    <div
      className={`inline-flex items-center select-none ${
        stacked ? "flex-col text-center gap-3.5" : "gap-2.5"
      }`}
    >
      <svg
        width={iconSizes[size]}
        height={iconSizes[size]}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M32 4L56 24L32 60L8 24L32 4Z"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M14 24H50M21 15L26 24L32 52L38 24L43 15"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="24" r="3.2" fill={accentColor} />
        <path
          d="M32 1.5V4M32 60V62.5M4 24H7M57 24H60"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <div
        className={`flex flex-col leading-none ${
          stacked ? "items-center text-center" : ""
        }`}
      >
        <span
          className={`font-display font-semibold ${textSizes[size]} ${primaryText}`}
        >
          {BRAND_CONFIG.name}
        </span>
        {showSubtitle && (
          <span
            className={`mt-1.5 text-[9px] sm:text-[10px] font-medium tracking-[0.34em] uppercase ${
              stacked ? "pl-[0.34em]" : ""
            } ${subText}`}
          >
            {BRAND_CONFIG.subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
