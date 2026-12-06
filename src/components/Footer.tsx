"use client";

import React from "react";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";
import { useCatalogue } from "./CatalogueProvider";

export function Footer() {
  const { snapshot } = useCatalogue();

  return (
    <footer className="mt-16 bg-[#3D0E18] text-[#FAF8F3] border-t border-[#B79555]/35">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-4">
            <BrandLogo size="lg" theme="light" showSubtitle />
            <p className="text-xs sm:text-sm text-[#FAF8F3]/75 leading-relaxed max-w-xs">
              {BRAND_CONFIG.tagline}. Browse curated bridal, heritage, and
              daily-wear designs effortlessly on any screen.
            </p>
            <div className="inline-block rounded-full border border-[#B79555]/40 px-3.5 py-1.5 text-[11px] tracking-wider uppercase text-[#DFCA9F]">
              Design Showcase Catalogue
            </div>
          </div>

          {/* 9 Primary Categories */}
          <div className="md:col-span-5">
            <h3 className="font-display text-base font-medium text-[#DFCA9F]">
              Jewellery Categories
            </h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#FAF8F3]/80">
              {snapshot.categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="hover:text-[#DFCA9F] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Collections */}
          <div className="md:col-span-3">
            <h3 className="font-display text-base font-medium text-[#DFCA9F]">
              Explore By
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-[#FAF8F3]/80">
              <li>
                <Link
                  href="/catalogue"
                  className="hover:text-[#DFCA9F] transition-colors"
                >
                  All Jewellery Designs
                </Link>
              </li>
              <li>
                <Link
                  href="/catalogue?gender=Ladies"
                  className="hover:text-[#DFCA9F] transition-colors"
                >
                  Ladies Collection
                </Link>
              </li>
              <li>
                <Link
                  href="/catalogue?gender=Gents"
                  className="hover:text-[#DFCA9F] transition-colors"
                >
                  Gents Collection
                </Link>
              </li>
              <li>
                <Link
                  href="/catalogue?featured=1"
                  className="hover:text-[#DFCA9F] transition-colors"
                >
                  Featured Signatures
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#FAF8F3]/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#FAF8F3]/60">
          <p>
            © {new Date().getFullYear()} {BRAND_CONFIG.name}{" "}
            {BRAND_CONFIG.subtitle}. Visual Design Catalogue.
          </p>
          <p>Crafted for crystal-clear mobile &amp; desktop viewing.</p>
        </div>
      </div>
    </footer>
  );
}
