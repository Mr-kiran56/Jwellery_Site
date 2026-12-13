"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Search,
  Upload,
} from "lucide-react";
import type { Product, ProductPageResult } from "@/lib/types";
import { useCatalogue } from "./CatalogueProvider";
import { CategoryIcon } from "./CategoryIcon";
import { ProductCard } from "./ProductCard";

interface CatalogueBrowserProps {
  initialCategorySlug?: string;
  initialSubcategorySlug?: string;
  initialGender?: string;
  initialSearch?: string;
  initialFeaturedOnly?: boolean;
  initialPage: ProductPageResult;
}

const PAGE_SIZE = 20;

export function CatalogueBrowser({
  initialCategorySlug = "",
  initialSubcategorySlug = "",
  initialGender = "All",
  initialSearch = "",
  initialFeaturedOnly = false,
  initialPage,
}: CatalogueBrowserProps) {
  const { snapshot, isAdmin, catalogueRevision } = useCatalogue();

  const [selectedCategorySlug, setSelectedCategorySlug] =
    useState(initialCategorySlug);
  const [selectedSubSlug, setSelectedSubSlug] = useState(
    initialSubcategorySlug
  );
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedGender, setSelectedGender] = useState<string>(
    initialGender || "All"
  );
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [featuredOnly, setFeaturedOnly] = useState(initialFeaturedOnly);
  const [catMenuOpen, setCatMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>(initialPage.products);
  const [totalCount, setTotalCount] = useState<number>(initialPage.totalCount);
  const [hasMore, setHasMore] = useState<boolean>(initialPage.hasMore);
  const [loadingPage, setLoadingPage] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string>("");

  const catMenuRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    setSearchQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        catMenuRef.current &&
        !catMenuRef.current.contains(e.target as Node)
      ) {
        setCatMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCatMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const buildQueryParams = useCallback(
    (offset: number) => {
      const sp = new URLSearchParams();
      sp.set("offset", String(offset));
      sp.set("limit", String(PAGE_SIZE));
      if (selectedCategorySlug) sp.set("category", selectedCategorySlug);
      if (selectedSubSlug) sp.set("sub", selectedSubSlug);
      if (selectedTypeId) sp.set("type", selectedTypeId);
      if (selectedGender && selectedGender !== "All") {
        sp.set("gender", selectedGender);
      }
      if (featuredOnly) sp.set("featured", "1");
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      if (isAdmin) sp.set("admin", "1");
      return sp.toString();
    },
    [
      selectedCategorySlug,
      selectedSubSlug,
      selectedTypeId,
      selectedGender,
      featuredOnly,
      searchQuery,
      isAdmin,
    ]
  );

  // Re-fetch first page when filters/search or admin revision change
  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoadingPage(true);
      setFetchError("");

      try {
        const res = await fetch(`/api/products?${buildQueryParams(0)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error("Failed to load designs.");
        const data = (await res.json()) as ProductPageResult;
        setProducts(data.products);
        setTotalCount(data.totalCount);
        setHasMore(data.hasMore);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setFetchError(
            err instanceof Error ? err.message : "Unable to load designs."
          );
        }
      } finally {
        if (!ctrl.signal.aborted) {
          setLoadingPage(false);
        }
      }
    }, searchQuery.trim() ? 220 : 0);

    return () => window.clearTimeout(timer);
  }, [buildQueryParams, catalogueRevision, searchQuery]);

  const loadNextPage = useCallback(async () => {
    if (loadingMore || loadingPage || !hasMore) return;
    setLoadingMore(true);
    setFetchError("");
    try {
      const res = await fetch(`/api/products?${buildQueryParams(products.length)}`);
      if (!res.ok) throw new Error("Failed to load more designs.");
      const data = (await res.json()) as ProductPageResult;
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const additions = data.products.filter((p) => !seen.has(p.id));
        return [...prev, ...additions];
      });
      setTotalCount(data.totalCount);
      setHasMore(data.hasMore);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : "Unable to load more designs."
      );
    } finally {
      setLoadingMore(false);
    }
  }, [buildQueryParams, hasMore, loadingMore, loadingPage, products.length]);

  // Progressive bottom-scroll IntersectionObserver
  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || !hasMore || loadingMore || loadingPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextPage();
        }
      },
      { rootMargin: "360px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadingPage, loadNextPage]);

  const selectCategory = (slug: string) => {
    setSelectedCategorySlug(slug);
    setSelectedSubSlug("");
    setSelectedTypeId("");
    const nextCat = snapshot.categories.find((c) => c.slug === slug);
    if (nextCat?.fixed_gender) {
      setSelectedGender(nextCat.fixed_gender);
    } else {
      setSelectedGender("All");
    }
    setCatMenuOpen(false);
  };

  const activeCategory = useMemo(
    () => snapshot.categories.find((c) => c.slug === selectedCategorySlug),
    [snapshot.categories, selectedCategorySlug]
  );

  const visibleSubcategories = useMemo(() => {
    if (!activeCategory) return [];
    return snapshot.subcategories.filter(
      (s) => s.category_id === activeCategory.id
    );
  }, [activeCategory, snapshot.subcategories]);

  const activeSubcategory = useMemo(
    () => visibleSubcategories.find((s) => s.slug === selectedSubSlug),
    [visibleSubcategories, selectedSubSlug]
  );

  const visibleProductTypes = useMemo(() => {
    if (!activeCategory) return [];
    return snapshot.product_types.filter(
      (t) =>
        t.category_id === activeCategory.id &&
        (!activeSubcategory ||
          !t.subcategory_id ||
          t.subcategory_id === activeSubcategory.id)
    );
  }, [activeCategory, activeSubcategory, snapshot.product_types]);

  const allowedGenders = activeCategory?.fixed_gender
    ? [activeCategory.fixed_gender]
    : ["All", "Ladies", "Gents", "Both"];

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center flex-wrap gap-1.5 text-xs text-[#8A6D3B]"
      >
        <Link href="/" className="hover:text-[#641E2B] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link
          href="/catalogue"
          onClick={() => {
            setSelectedCategorySlug("");
            setSelectedSubSlug("");
            setSelectedTypeId("");
          }}
          className="hover:text-[#641E2B] transition-colors"
        >
          Jewellery Catalogue
        </Link>
        {activeCategory && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-medium text-[#641E2B]">
              {activeCategory.name}
            </span>
          </>
        )}
        {activeSubcategory && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-medium text-[#282522]">
              {activeSubcategory.name}
            </span>
          </>
        )}
      </nav>

      {/* Page Header */}
      <div className="mt-4 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#B79555]/25">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#282522]">
            {activeCategory ? activeCategory.name : "All Jewellery Designs"}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#282522]/70 max-w-2xl">
            {activeCategory?.description ||
              "Explore our complete visual collection across signature heritage and contemporary categories."}
          </p>
        </div>
        <div className="text-xs font-medium text-[#8A6D3B] shrink-0">
          {totalCount > products.length
            ? `Showing ${products.length} of ${totalCount} designs`
            : `Showing ${totalCount} ${totalCount === 1 ? "design" : "designs"}`}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-5 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search + Category Quick Select */}
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="flex items-center rounded-xl border border-[#B79555]/40 bg-white px-3.5 py-2 flex-1 max-w-md focus-within:border-[#641E2B]">
              <Search className="w-4 h-4 text-[#8A6D3B] mr-2 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by jewellery name or code..."
                className="w-full bg-transparent text-sm text-[#282522] focus:outline-none"
              />
            </div>

            {/* Category Picker */}
            <div ref={catMenuRef} className="relative sm:min-w-[230px]">
              <button
                type="button"
                aria-expanded={catMenuOpen}
                onClick={() => setCatMenuOpen((o) => !o)}
                className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[#B79555]/45 bg-white px-3.5 py-2.5 text-sm font-medium text-[#282522] shadow-[0_1px_6px_rgba(40,37,34,0.03)] hover:border-[#641E2B] transition-colors"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FAF8F3] text-[#641E2B]">
                    <CategoryIcon
                      slug={activeCategory?.slug || "all"}
                      className="w-3.5 h-3.5"
                    />
                  </span>
                  <span className="truncate">
                    {activeCategory ? activeCategory.name : "All Categories"}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#8A6D3B] shrink-0 transition-transform duration-200 ${
                    catMenuOpen ? "rotate-180 text-[#641E2B]" : ""
                  }`}
                />
              </button>

              {catMenuOpen && (
                <div className="absolute left-0 right-0 sm:w-72 top-full mt-2 z-30 rounded-2xl border border-[#B79555]/35 bg-white p-2 shadow-2xl max-h-[65vh] overflow-y-auto">
                  <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
                    Select Category
                  </div>

                  <button
                    type="button"
                    onClick={() => selectCategory("")}
                    className={`mt-1 w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                      selectedCategorySlug === ""
                        ? "bg-[#641E2B] text-[#FAF8F3]"
                        : "text-[#282522] hover:bg-[#FAF8F3]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <CategoryIcon slug="all" className="w-4 h-4" />
                      All Categories
                    </span>
                    {selectedCategorySlug === "" && (
                      <Check className="w-4 h-4 text-[#DFCA9F]" />
                    )}
                  </button>

                  <div className="my-1.5 border-t border-[#FAF8F3]" />

                  <div className="space-y-0.5">
                    {snapshot.categories.map((cat) => {
                      const active = selectedCategorySlug === cat.slug;
                      const catCount = snapshot.categoryCounts?.[cat.id] ?? 0;

                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => selectCategory(cat.slug)}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                            active
                              ? "bg-[#641E2B] text-[#FAF8F3]"
                              : "text-[#282522] hover:bg-[#FAF8F3]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                active
                                  ? "bg-white/15 text-[#DFCA9F]"
                                  : "bg-[#FAF8F3] text-[#641E2B]"
                              }`}
                            >
                              <CategoryIcon
                                slug={cat.slug}
                                className="w-3.5 h-3.5"
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-medium truncate">
                                {cat.name}
                              </span>
                              {cat.fixed_gender && (
                                <span
                                  className={`block text-[10px] ${
                                    active
                                      ? "text-[#DFCA9F]"
                                      : "text-[#8A6D3B]"
                                  }`}
                                >
                                  {cat.fixed_gender} Only
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                active
                                  ? "bg-white/15 text-white"
                                  : "bg-[#FAF8F3] text-[#8A6D3B]"
                              }`}
                            >
                              {catCount}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#DFCA9F]" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Gender Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-[#B79555]/30 bg-white p-1 gap-1">
              {allowedGenders.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGender(g)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedGender === g
                      ? "bg-[#641E2B] text-[#FAF8F3]"
                      : "text-[#282522] hover:bg-[#FAF8F3]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Subcategory Pills */}
        {visibleSubcategories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedSubSlug("");
                setSelectedTypeId("");
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                selectedSubSlug === ""
                  ? "bg-[#641E2B] border-[#641E2B] text-white"
                  : "bg-white border-[#B79555]/35 text-[#282522] hover:border-[#641E2B]"
              }`}
            >
              All {activeCategory?.name}
            </button>
            {visibleSubcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSelectedSubSlug(sub.slug);
                  setSelectedTypeId("");
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                  selectedSubSlug === sub.slug
                    ? "bg-[#641E2B] border-[#641E2B] text-white"
                    : "bg-white border-[#B79555]/35 text-[#282522] hover:border-[#641E2B]"
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}

        {/* Product Type Chips — Single Scrollable Row */}
        {visibleProductTypes.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <span className="shrink-0 whitespace-nowrap text-[11px] uppercase tracking-wider text-[#8A6D3B] font-medium">
              Style:
            </span>
            <button
              type="button"
              onClick={() => setSelectedTypeId("")}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs border transition-colors ${
                selectedTypeId === ""
                  ? "bg-[#FAF8F3] border-[#641E2B] text-[#641E2B] font-medium"
                  : "bg-white border-[#B79555]/25 text-[#282522]/75"
              }`}
            >
              All Styles
            </button>
            {visibleProductTypes.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setSelectedTypeId(pt.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs border transition-colors ${
                  selectedTypeId === pt.id
                    ? "bg-[#FAF8F3] border-[#641E2B] text-[#641E2B] font-medium"
                    : "bg-white border-[#B79555]/25 text-[#282522]/75"
                }`}
              >
                {pt.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {fetchError && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {fetchError}
        </div>
      )}

      {/* Product Grid */}
      {loadingPage ? (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#B79555]/20 bg-white p-3 space-y-3 animate-pulse"
            >
              <div className="aspect-square rounded-xl bg-[#F4EFE4]" />
              <div className="h-3 w-1/2 rounded bg-[#EDE5D4]" />
              <div className="h-4 w-3/4 rounded bg-[#E6DCC7]" />
            </div>
          ))}
        </div>
      ) : products.length > 0 ? (
        <>
          <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
            {products.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 8}
              />
            ))}
          </div>

          {/* Progressive Bottom-Scroll Pagination Sentinel */}
          <div
            ref={loadMoreSentinelRef}
            className="mt-8 flex flex-col items-center justify-center py-4"
          >
            {loadingMore && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8A6D3B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#641E2B]" />
                Loading more designs...
              </div>
            )}
            {!loadingMore && hasMore && (
              <button
                type="button"
                onClick={() => void loadNextPage()}
                className="rounded-full border border-[#B79555]/45 bg-white px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[#641E2B] hover:bg-[#FAF8F3] transition-colors"
              >
                Load More Designs ({totalCount - products.length} remaining)
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-10 rounded-3xl border border-[#B79555]/25 bg-white px-6 py-16 text-center">
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            fill="none"
            className="mx-auto text-[#B79555]"
          >
            <path
              d="M32 6L54 24L32 58L10 24L32 6Z"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path d="M12 24H52" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <h2 className="mt-4 font-display text-2xl font-medium text-[#282522]">
            {activeCategory
              ? `${activeCategory.name} Collection Coming Soon`
              : "No Matching Designs Found"}
          </h2>
          <p className="mt-2 text-sm text-[#282522]/65 max-w-md mx-auto">
            {activeCategory
              ? `No designs have been uploaded under ${activeCategory.name} yet. Check back soon or explore our other curated collections.`
              : "Try clearing your search or switching gender and category filters."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCategorySlug("");
                setSelectedSubSlug("");
                setSelectedTypeId("");
                setSelectedGender("All");
                setSearchQuery("");
                setFeaturedOnly(false);
              }}
              className="rounded-full bg-[#641E2B] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-white hover:bg-[#4A141F]"
            >
              View All Designs
            </button>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-full border border-[#B79555] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[#641E2B] hover:bg-[#FAF8F3]"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload {activeCategory?.name || "Designs"}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
