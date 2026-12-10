"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useCatalogue } from "./CatalogueProvider";
import { CategoryIcon } from "./CategoryIcon";

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const showBackArrow = pathname !== "/";
  const {
    snapshot,
    isAdmin,
    favouriteIds,
    wishlistToken,
    setFavouritesDrawerOpen,
  } = useCatalogue();

  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setMobileMenuOpen(false);
    if (q) {
      router.push(`/catalogue?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/catalogue");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#B79555]/25 shadow-[0_2px_14px_rgba(40,37,34,0.04)]">
        {/* Subtle Top Luxury Announcement Strip */}
        <div className="bg-[#641E2B] text-[#FAF8F3] text-[10px] sm:text-xs tracking-[0.18em] uppercase text-center py-1.5 px-4">
          Curated Heritage &amp; Contemporary Gold Designs · Visual Catalogue
        </div>

        {/* Main Header Row */}
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex h-16 sm:h-[72px] items-center justify-between gap-3">
            {/* Back Arrow (subpages) + Mobile Menu Trigger + Brand */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              {showBackArrow && (
                <button
                  type="button"
                  aria-label="Go back"
                  onClick={() => {
                    if (window.history.length > 1) router.back();
                    else router.push("/");
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#641E2B] hover:bg-[#FAF8F3] transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full text-[#641E2B] hover:bg-[#FAF8F3] transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <Link href="/" className="shrink-0">
                <BrandLogo size="md" theme="dark" />
              </Link>
            </div>

            {/* Desktop Search Pill */}
            <form
              onSubmit={handleSearch}
              className="hidden md:flex flex-1 max-w-md lg:max-w-lg mx-4 items-center rounded-full border border-[#B79555]/45 bg-[#FAF8F3]/75 px-4 py-2 focus-within:border-[#641E2B] focus-within:bg-white transition-all"
            >
              <Search className="w-4 h-4 text-[#8A6D3B] shrink-0 mr-2.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rings, bangles, necklets, pendants..."
                className="w-full bg-transparent text-sm text-[#282522] placeholder:text-[#282522]/45 focus:outline-none"
              />
            </form>

            {/* Right Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <div className="hidden sm:flex items-center rounded-full bg-[#FAF8F3] border border-[#B79555]/30 p-0.5 text-xs">
                <Link
                  href="/catalogue?gender=Ladies"
                  className="px-3 py-1.5 rounded-full text-[#282522] hover:bg-white hover:text-[#641E2B] transition-colors font-medium"
                >
                  Ladies
                </Link>
                <Link
                  href="/catalogue?gender=Gents"
                  className="px-3 py-1.5 rounded-full text-[#282522] hover:bg-white hover:text-[#641E2B] transition-colors font-medium"
                >
                  Gents
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setFavouritesDrawerOpen(true)}
                aria-label="Wishlist"
                className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-[#B79555]/30 bg-[#FAF8F3]/70 px-3 text-xs font-medium text-[#641E2B] hover:bg-[#FAF8F3] transition-colors"
              >
                <Heart
                  className={`w-4 h-4 ${
                    favouriteIds.length > 0
                      ? "fill-[#641E2B] text-[#641E2B]"
                      : ""
                  }`}
                />
                <span className="hidden sm:inline">Wishlist</span>
                {favouriteIds.length > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#641E2B] px-1 text-[10px] font-semibold text-white">
                    {favouriteIds.length}
                  </span>
                )}
              </button>

              {/* Admin Portal Shortcut — Rendered ONLY when authenticated as Admin */}
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#641E2B] px-3.5 text-xs font-medium text-[#FAF8F3] hover:bg-[#4A141F] shadow-sm transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#DFCA9F]" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              )}
            </div>
          </div>

          {/* Mobile Search Bar */}
          <form
            onSubmit={handleSearch}
            className="md:hidden pb-3 flex items-center"
          >
            <div className="flex w-full items-center rounded-full border border-[#B79555]/45 bg-[#FAF8F3] px-3.5 py-2 focus-within:border-[#641E2B] focus-within:bg-white">
              <Search className="w-4 h-4 text-[#8A6D3B] shrink-0 mr-2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jewellery designs..."
                className="w-full bg-transparent text-sm text-[#282522] placeholder:text-[#282522]/45 focus:outline-none"
              />
            </div>
          </form>
        </div>

        {/* Desktop 9-Category Ribbon */}
        <nav
          aria-label="Primary jewellery categories"
          className="hidden lg:block border-t border-[#FAF8F3] bg-white relative"
        >
          <div className="mx-auto max-w-7xl px-6 flex items-center justify-center gap-1 xl:gap-3">
            <Link
              href="/catalogue"
              className="px-3 py-2.5 text-xs font-medium tracking-wide text-[#641E2B] hover:text-[#B79555] transition-colors whitespace-nowrap"
            >
              All Designs
            </Link>
            {snapshot.categories.map((cat) => {
              const subs = snapshot.subcategories.filter(
                (s) => s.category_id === cat.id
              );
              const isHovered = hoveredCatId === cat.id;

              return (
                <div
                  key={cat.id}
                  onMouseEnter={() => setHoveredCatId(cat.id)}
                  onMouseLeave={() => setHoveredCatId(null)}
                  className="relative"
                >
                  <Link
                    href={`/category/${cat.slug}`}
                    className="inline-flex items-center gap-1 px-2.5 xl:px-3 py-2.5 text-xs font-medium tracking-wide text-[#282522] hover:text-[#641E2B] transition-colors whitespace-nowrap"
                  >
                    <span>{cat.name}</span>
                    {subs.length > 0 && (
                      <ChevronDown className="w-3 h-3 text-[#B79555]" />
                    )}
                  </Link>

                  {isHovered && subs.length > 0 && (
                    <div className="absolute left-0 top-full z-50 w-64 rounded-b-2xl border border-[#B79555]/30 bg-white p-2.5 shadow-2xl">
                      <div className="flex items-center gap-2 px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-[#8A6D3B] font-semibold border-b border-[#FAF8F3]">
                        <CategoryIcon
                          slug={cat.slug}
                          className="w-4 h-4 text-[#641E2B]"
                        />
                        <span>{cat.name}</span>
                      </div>
                      <div className="mt-1.5 flex flex-col">
                        {subs.map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/category/${cat.slug}?sub=${sub.slug}`}
                            onClick={() => setHoveredCatId(null)}
                            className="rounded-lg px-3 py-2 text-xs text-[#282522] hover:bg-[#FAF8F3] hover:text-[#641E2B] transition-colors"
                          >
                            {sub.name}
                          </Link>
                        ))}
                        <Link
                          href={`/category/${cat.slug}`}
                          onClick={() => setHoveredCatId(null)}
                          className="mt-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#641E2B] bg-[#FAF8F3] hover:bg-[#641E2B] hover:text-white transition-colors"
                        >
                          View All {cat.name} →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Mobile Scrollable Category Chips */}
        <div className="lg:hidden border-t border-[#FAF8F3] bg-white/95">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-3 py-2">
            <Link
              href="/catalogue"
              className="shrink-0 rounded-full border border-[#B79555]/40 bg-[#FAF8F3] px-3 py-1 text-xs font-medium text-[#641E2B]"
            >
              All
            </Link>
            {snapshot.categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="shrink-0 rounded-full border border-[#B79555]/25 bg-white px-3 py-1 text-xs font-medium text-[#282522] hover:border-[#641E2B] hover:text-[#641E2B] whitespace-nowrap"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </header>

      {/* Full-Height Mobile Navigation Drawer (Rendered OUTSIDE backdrop-blur header so fixed inset-0 spans full 100dvh!) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
          />
          <aside
            aria-label="Mobile navigation menu"
            className="relative z-10 w-[86vw] max-w-[360px] h-[100dvh] bg-white shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Top Drawer Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#B79555]/20 bg-white shrink-0">
              <BrandLogo size="sm" theme="dark" showSubtitle />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#B79555]/25 bg-[#FAF8F3] text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Luxury Highlight Card (Inspired by Tanishq Mobile Drawer) */}
            <div className="px-4 pt-4 pb-2 shrink-0">
              <div className="rounded-2xl bg-gradient-to-br from-[#FBF4F4] via-[#FAF8F3] to-[#F6EFE2] border border-[#641E2B]/15 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#641E2B]">
                      Explore Curated Gold
                    </p>
                    <p className="text-[11px] text-[#282522]/70 mt-0.5">
                      {wishlistToken
                        ? `Device Pass: ${wishlistToken}`
                        : "Save designs for 7 days"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setFavouritesDrawerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#641E2B]/20 px-3 py-1.5 text-[11px] font-medium text-[#641E2B] shadow-xs"
                  >
                    <Heart className="w-3.5 h-3.5 fill-[#641E2B]" />
                    <span>{favouriteIds.length}</span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-medium">
                  <Link
                    href="/catalogue?gender=Ladies"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-white border border-[#B79555]/25 py-1.5 text-center text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
                  >
                    Ladies
                  </Link>
                  <Link
                    href="/catalogue?gender=Gents"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-white border border-[#B79555]/25 py-1.5 text-center text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
                  >
                    Gents
                  </Link>
                  <Link
                    href="/catalogue?featured=1"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-white border border-[#B79555]/25 py-1.5 text-center text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-[#B79555]" />
                    Featured
                  </Link>
                </div>
              </div>
            </div>

            {/* Scrollable Category List with Fine-Line Icons & Expandable Subcategories */}
            <div className="flex-1 overflow-y-auto px-3 py-2 divide-y divide-[#FAF8F3]">
              <Link
                href="/catalogue"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-2 py-3.5 rounded-xl hover:bg-[#FAF8F3] transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F3] border border-[#B79555]/25 text-[#641E2B]">
                    <CategoryIcon slug="all" className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-medium text-[#282522]">
                      All Jewellery
                    </div>
                    <div className="text-[10px] text-[#8A6D3B]">
                      {
                        snapshot.products.filter(
                          (p) => p.is_active && !p.is_unclassified
                        ).length
                      }{" "}
                      curated designs
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#641E2B]/60" />
              </Link>

              {snapshot.categories.map((cat) => {
                const subs = snapshot.subcategories.filter(
                  (s) => s.category_id === cat.id
                );
                const count = snapshot.products.filter(
                  (p) => p.is_active && p.category_id === cat.id
                ).length;
                const isExpanded = expandedCatId === cat.id;

                return (
                  <div key={cat.id} className="py-1">
                    <div className="flex items-center justify-between rounded-xl hover:bg-[#FAF8F3] transition-colors">
                      <Link
                        href={`/category/${cat.slug}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 flex items-center gap-3.5 px-2 py-3"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF8F3] border border-[#B79555]/25 text-[#641E2B]">
                          <CategoryIcon slug={cat.slug} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#282522] truncate">
                            {cat.name}
                          </div>
                          <div className="text-[10px] text-[#8A6D3B] flex items-center gap-1.5">
                            <span>
                              {count > 0 ? `${count} designs` : "Explore"}
                            </span>
                            {cat.fixed_gender && (
                              <>
                                <span>·</span>
                                <span>{cat.fixed_gender} Only</span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>

                      {subs.length > 0 ? (
                        <button
                          type="button"
                          aria-label={`Toggle ${cat.name} subcategories`}
                          onClick={() =>
                            setExpandedCatId(isExpanded ? null : cat.id)
                          }
                          className="p-3 text-[#641E2B]/70 hover:text-[#641E2B]"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      ) : (
                        <Link
                          href={`/category/${cat.slug}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="p-3 text-[#641E2B]/60"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      )}
                    </div>

                    {isExpanded && subs.length > 0 && (
                      <div className="ml-12 mr-2 mb-2 pl-3 border-l border-[#B79555]/35 space-y-1">
                        {subs.map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/category/${cat.slug}?sub=${sub.slug}`}
                            onClick={() => setMobileMenuOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 text-xs text-[#282522]/85 hover:bg-[#FAF8F3] hover:text-[#641E2B]"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isAdmin && (
              <div className="p-4 border-t border-[#B79555]/20 bg-[#FAF8F3] shrink-0">
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#641E2B] py-3 text-xs font-medium uppercase tracking-wider text-[#FAF8F3]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#DFCA9F]" />
                  Open Admin Dashboard
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
