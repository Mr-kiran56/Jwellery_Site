"use client";

import React, { useEffect, useState } from "react";
import { BRAND_CONFIG } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";

const SPLASH_SESSION_KEY = "simhachala_splash_seen_v1";

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
        setVisible(false);
        return;
      }
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Proceed with splash even if sessionStorage is restricted
    }

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, BRAND_CONFIG.splashDurationMs - 350);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, BRAND_CONFIG.splashDurationMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-label={`${BRAND_CONFIG.name} welcome splash`}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF8F3] bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.75)_0%,rgba(250,248,243,1)_68%)] px-6 transition-opacity duration-500 ease-out ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="animate-splash-in flex flex-col items-center justify-center text-center max-w-lg mx-auto">
        <BrandLogo size="splash" theme="dark" showSubtitle stacked />
      </div>
    </div>
  );
}
