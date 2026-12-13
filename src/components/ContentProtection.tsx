"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BRAND_CONFIG } from "@/config/brand";

/**
 * Multi-layer browser deterrence against casual saving, dragging, printing, and key-based captures.
 * Note: Native OS hardware screenshots on Android/iOS cannot be blocked by any web browser,
 * so this pairs DOM/shortcut deterrence with subtle on-image brand watermarks.
 */
export function ContentProtection() {
  const pathname = usePathname();
  const [privacyVeil, setPrivacyVeil] = useState(false);

  const isAdminRoute = pathname?.startsWith("/admin");

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.tagName === "IMG" ||
        target.tagName === "VIDEO" ||
        target.closest("[data-protected-media='true']")
      ) {
        e.preventDefault();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "IMG" ||
          target.tagName === "VIDEO" ||
          target.closest("[data-protected-media='true']"))
      ) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAdminRoute) return;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Block common save / view-source / print / devtools shortcuts
      if (
        (mod && (key === "s" || key === "u" || key === "p")) ||
        (mod && e.shiftKey && (key === "i" || key === "j" || key === "c" || key === "s")) ||
        e.key === "F12"
      ) {
        e.preventDefault();
      }

      if (e.key === "PrintScreen") {
        setPrivacyVeil(true);
        window.setTimeout(() => setPrivacyVeil(false), 1200);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!isAdminRoute && e.key === "PrintScreen") {
        setPrivacyVeil(true);
        window.setTimeout(() => setPrivacyVeil(false), 1200);
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("dragstart", handleDragStart);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("dragstart", handleDragStart);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [isAdminRoute]);

  if (!privacyVeil) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[120] bg-[#FAF8F3]/95 backdrop-blur-xl flex items-center justify-center pointer-events-none"
    >
      <div className="text-center px-6">
        <p className="font-display text-2xl font-semibold text-[#641E2B]">
          {BRAND_CONFIG.name} {BRAND_CONFIG.subtitle}
        </p>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[#8A6D3B]">
          Protected Design Showcase
        </p>
      </div>
    </div>
  );
}
