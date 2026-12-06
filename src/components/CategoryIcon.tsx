import React from "react";

/**
 * Fine-line luxury jewellery SVG icons tailored to each of the 9 exact categories
 * (inspired by fine Indian jewellery storefront navigation).
 */
export function CategoryIcon({
  slug,
  className = "w-5 h-5",
}: {
  slug: string;
  className?: string;
}) {
  switch (slug) {
    case "mangalsutra-dollar":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <path d="M5 4c1.5 6 4.5 9.5 7 9.5S17.5 10 19 4" strokeLinecap="round" />
          <circle cx="8" cy="10" r="0.8" fill="currentColor" />
          <circle cx="16" cy="10" r="0.8" fill="currentColor" />
          <path d="M12 13.5l2.8 3.2-2.8 3.6-2.8-3.6L12 13.5z" strokeLinejoin="round" />
        </svg>
      );
    case "pendants":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <path d="M6 3l6 8.5L18 3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 11.5l3.5 4.2-3.5 4.8-3.5-4.8L12 11.5z" strokeLinejoin="round" />
          <circle cx="12" cy="16" r="1" fill="currentColor" />
        </svg>
      );
    case "side-mopu":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <path d="M5 17c2-6 5-10 9.5-10 2.5 0 4.5 1.8 4.5 4.2 0 2.6-2.2 4.5-4.8 4.5-2 0-3.2-1.2-3.2-2.7" strokeLinecap="round" />
          <circle cx="6.5" cy="18" r="1.3" />
          <circle cx="10.5" cy="18.5" r="1.1" />
          <circle cx="14.5" cy="18" r="1" />
        </svg>
      );
    case "earrings":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <circle cx="8" cy="5.5" r="1.8" />
          <path d="M5.5 14c0-2.5 1.1-4.5 2.5-4.5s2.5 2 2.5 4.5H5.5z" strokeLinejoin="round" />
          <circle cx="16" cy="5.5" r="1.8" />
          <path d="M13.5 14c0-2.5 1.1-4.5 2.5-4.5s2.5 2 2.5 4.5h-5z" strokeLinejoin="round" />
          <path d="M6.5 16.5v1M8 16.5v1.3M9.5 16.5v1M14.5 16.5v1M16 16.5v1.3M17.5 16.5v1" strokeLinecap="round" />
        </svg>
      );
    case "necklets":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <path d="M4.5 6.5c1.5 6.5 4.8 10 7.5 10s6-3.5 7.5-10" strokeLinecap="round" />
          <circle cx="12" cy="16.8" r="1.5" />
          <circle cx="8.2" cy="14.8" r="1" />
          <circle cx="15.8" cy="14.8" r="1" />
          <path d="M12 18.5v2" strokeLinecap="round" />
        </svg>
      );
    case "rings":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <circle cx="12" cy="14.5" r="6" />
          <path d="M9.5 8.5L12 4.5l2.5 4-2.5 1.8-2.5-1.8z" strokeLinejoin="round" />
        </svg>
      );
    case "kada":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <ellipse cx="12" cy="12" rx="7.5" ry="5.5" />
          <ellipse cx="12" cy="12" rx="5.2" ry="3.4" />
          <circle cx="12" cy="6.5" r="1" fill="currentColor" />
        </svg>
      );
    case "bangles":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <ellipse cx="10.5" cy="11.5" rx="6.5" ry="4.5" />
          <ellipse cx="13.5" cy="13.5" rx="6.5" ry="4.5" />
        </svg>
      );
    case "bracelets":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <rect x="4.5" y="7.5" width="15" height="9" rx="4.5" />
          <circle cx="12" cy="7.5" r="1.5" fill="currentColor" />
          <path d="M8 16.5h8" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
          <path d="M12 3l8 6.5L12 21 4 9.5 12 3z" strokeLinejoin="round" />
          <path d="M4.5 9.5h15" />
        </svg>
      );
  }
}
