"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Eye,
  EyeOff,
  FolderTree,
  Images,
  LayoutGrid,
  Loader2,
  LogOut,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { Product, ProductPageResult } from "@/lib/types";
import { useCatalogue } from "@/components/CatalogueProvider";
import { AdminBannersPanel } from "./AdminBannersPanel";
import { AdminCategoriesPanel } from "./AdminCategoriesPanel";
import { AdminLoginCard } from "./AdminLoginCard";
import { AdminSortableProducts } from "./AdminSortableProducts";
import { AdminUploadPanel } from "./AdminUploadPanel";
import { AdminWhatsAppPanel } from "./AdminWhatsAppPanel";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

type AdminTab =
  | "manage"
  | "upload"
  | "arrange"
  | "categories"
  | "banners"
  | "whatsapp";

const ADMIN_PAGE_SIZE = 30;

export function AdminDashboard({
  supabaseEnabled,
}: {
  supabaseEnabled: boolean;
}) {
  const {
    snapshot,
    catalogueRevision,
    isAdmin,
    setIsAdmin,
    refreshCatalogue,
    openAdminEdit,
  } = useCatalogue();

  const [activeTab, setActiveTab] = useState<AdminTab>("manage");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "unclassified" | "hidden" | "featured"
  >("all");
  const [filterCatId, setFilterCatId] = useState("");

  const [recentUploads, setRecentUploads] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const handleLoginSuccess = async () => {
    setIsAdmin(true);
    const res = await fetch("/api/catalogue?admin=1", { cache: "no-store" });
    if (res.ok) {
      await refreshCatalogue();
    }
    window.location.reload();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setIsAdmin(false);
    window.location.href = "/";
  };

  const fetchProducts = useCallback(
    async (offset: number, append: boolean) => {
      if (!isAdmin) return;
      if (append) setLoadingMore(true);
      else setLoadingList(true);

      try {
        const sp = new URLSearchParams();
        sp.set("admin", "1");
        sp.set("offset", String(offset));
        sp.set("limit", String(ADMIN_PAGE_SIZE));
        sp.set("filter", filterMode);
        if (filterCatId) sp.set("category_id", filterCatId);
        if (search.trim()) sp.set("q", search.trim());

        const res = await fetch(`/api/products?${sp.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as ProductPageResult;

        setProducts((prev) => {
          if (!append) return data.products;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.products.filter((p) => !seen.has(p.id))];
        });
        setTotalMatched(data.totalCount);
        setHasMore(data.hasMore);
      } finally {
        setLoadingList(false);
        setLoadingMore(false);
      }
    },
    [isAdmin, filterMode, filterCatId, search]
  );

  // Sync full admin metadata (including inactive items/banners) on entering /admin
  useEffect(() => {
    if (!isAdmin) return;
    void refreshCatalogue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  // Load recent uploads (6 latest)
  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/products?admin=1&limit=6&offset=0", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<ProductPageResult>) : null))
      .then((data) => {
        if (data) {
          const sorted = [...data.products].sort((a, b) =>
            b.created_at.localeCompare(a.created_at)
          );
          setRecentUploads(sorted.slice(0, 6));
        }
      })
      .catch(() => {});
  }, [isAdmin, catalogueRevision]);

  // Debounced search & filter fetch
  useEffect(() => {
    if (!isAdmin || activeTab !== "manage") return;
    const t = window.setTimeout(
      () => void fetchProducts(0, false),
      search.trim() ? 220 : 0
    );
    return () => window.clearTimeout(t);
  }, [isAdmin, activeTab, fetchProducts, catalogueRevision, search]);

  if (!isAdmin) {
    return (
      <AdminLoginCard
        onSuccess={handleLoginSuccess}
        supabaseEnabled={supabaseEnabled}
      />
    );
  }

  const catMap = new Map(snapshot.categories.map((c) => [c.id, c.name]));
  const totalCountDisplay =
    snapshot.totalActiveCount !== undefined
      ? snapshot.totalActiveCount + (snapshot.unclassifiedCount ?? 0)
      : totalMatched;
  const unclassifiedCount = snapshot.unclassifiedCount ?? 0;

  const toggleProductField = async (
    id: string,
    patch: { is_active?: boolean; is_featured?: boolean }
  ) => {
    await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await refreshCatalogue();
  };

  const deleteProduct = async (id: string, name: string) => {
    if (!window.confirm(`Permanently delete "${name}"?`)) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    await refreshCatalogue();
  };

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#B79555]/30">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#8A6D3B]">
            <span>Admin Dashboard</span>
            <span>·</span>
            <span>
              {snapshot.mode === "supabase" ? "Supabase + R2 Live" : "Local Storage Mode"}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#282522]">
            Jewellery Catalogue Manager
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#B79555]/45 bg-white px-4 py-2 text-xs font-medium text-[#641E2B] hover:bg-[#FAF8F3]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Customer View
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#282522] px-4 py-2 text-xs font-medium text-[#FAF8F3] hover:bg-[#641E2B]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-[#B79555]/25 p-4">
          <div className="text-xs text-[#8A6D3B]">Total Designs</div>
          <div className="mt-1 font-display text-2xl font-semibold text-[#282522]">
            {totalCountDisplay}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#B79555]/25 p-4">
          <div className="text-xs text-[#8A6D3B]">Primary Categories</div>
          <div className="mt-1 font-display text-2xl font-semibold text-[#282522]">
            {snapshot.categories.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#B79555]/25 p-4">
          <div className="text-xs text-[#8A6D3B]">Subcategories</div>
          <div className="mt-1 font-display text-2xl font-semibold text-[#282522]">
            {snapshot.subcategories.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#B79555]/25 p-4">
          <div className="text-xs text-[#8A6D3B]">Active Hero Banners</div>
          <div className="mt-1 font-display text-2xl font-semibold text-[#282522]">
            {snapshot.hero_banners.filter((b) => b.is_active).length}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTab("manage");
            setFilterMode("unclassified");
          }}
          className="col-span-2 md:col-span-1 text-left rounded-2xl bg-[#FAF8F3] border border-[#B79555]/45 p-4 hover:border-[#641E2B] transition-colors"
        >
          <div className="flex items-center gap-1.5 text-xs text-[#641E2B] font-medium">
            <AlertCircle className="w-3.5 h-3.5" />
            Unclassified Queue
          </div>
          <div className="mt-1 font-display text-2xl font-semibold text-[#641E2B]">
            {unclassifiedCount}
          </div>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: "manage", label: "Manage Products", icon: LayoutGrid },
            { id: "upload", label: "Bulk Upload", icon: Upload },
            { id: "arrange", label: "Drag & Drop Order", icon: ArrowUpDown },
            { id: "categories", label: "Categories & Types", icon: FolderTree },
            { id: "banners", label: "Hero Banners", icon: Images },
            { id: "whatsapp", label: "WhatsApp", icon: WhatsAppIcon },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium border transition-colors ${
                active
                  ? "bg-[#641E2B] border-[#641E2B] text-[#FAF8F3] shadow-sm"
                  : "bg-white border-[#B79555]/30 text-[#282522] hover:border-[#641E2B]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "upload" && (
        <AdminUploadPanel onUploaded={refreshCatalogue} />
      )}

      {activeTab === "arrange" && (
        <AdminSortableProducts
          categories={snapshot.categories}
          catalogueRevision={catalogueRevision}
          onSaved={refreshCatalogue}
        />
      )}

      {activeTab === "categories" && (
        <AdminCategoriesPanel onChanged={refreshCatalogue} />
      )}

      {activeTab === "banners" && (
        <AdminBannersPanel onChanged={refreshCatalogue} />
      )}

      {activeTab === "whatsapp" && (
        <AdminWhatsAppPanel onSaved={refreshCatalogue} />
      )}

      {activeTab === "manage" && (
        <div className="space-y-6">
          {/* Recent Uploads Strip */}
          {recentUploads.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#B79555]/25 p-4 sm:p-5">
              <h2 className="font-display text-base font-semibold text-[#282522]">
                Recent Uploads
              </h2>
              <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {recentUploads.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openAdminEdit(item)}
                    className="group text-left rounded-xl border border-[#B79555]/20 bg-[#FAF8F3]/60 p-1.5 hover:border-[#641E2B]"
                  >
                    <div className="aspect-square rounded-lg overflow-hidden bg-white">
                      {item.images[0] && (
                        <img
                          src={
                            item.images[0].thumbnail_url ||
                            item.images[0].image_url
                          }
                          alt={item.name}
                          loading="lazy"
                          className="w-full h-full object-contain p-1"
                        />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-[#282522] truncate">
                      {item.name}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="rounded-2xl bg-white border border-[#B79555]/30 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row gap-3 justify-between">
              <div className="flex flex-1 items-center rounded-xl border border-[#B79555]/40 px-3 py-2 max-w-md">
                <Search className="w-4 h-4 text-[#8A6D3B] mr-2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by product name or code..."
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterCatId}
                  onChange={(e) => setFilterCatId(e.target.value)}
                  className="rounded-xl border border-[#B79555]/40 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="">All Categories</option>
                  {snapshot.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {(["all", "unclassified", "featured", "hidden"] as const).map(
                  (mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilterMode(mode)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium capitalize border ${
                        filterMode === mode
                          ? "bg-[#641E2B] border-[#641E2B] text-white"
                          : "bg-[#FAF8F3] border-[#B79555]/30 text-[#282522]"
                      }`}
                    >
                      {mode}
                    </button>
                  )
                )}
              </div>
            </div>

            {loadingList ? (
              <div className="flex items-center justify-center py-10 gap-2 text-xs text-[#8A6D3B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#641E2B]" />
                Loading catalogue items...
              </div>
            ) : products.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#282522]/60">
                No matching designs found. Upload designs in the Bulk Upload tab.
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#FAF8F3]">
                  {products.map((product) => (
                    <div
                      key={product.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                    >
                      <Link
                        href={`/product/${product.id}`}
                        className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="h-14 w-14 shrink-0 rounded-xl overflow-hidden bg-[#FAF8F3] border border-[#B79555]/25">
                          {product.images[0] && (
                            <img
                              src={
                                product.images[0].thumbnail_url ||
                                product.images[0].image_url
                              }
                              alt={product.name}
                              loading="lazy"
                              className="w-full h-full object-contain p-1"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-display text-sm font-semibold text-[#282522] truncate">
                              {product.name}
                            </p>
                            {product.is_unclassified && (
                              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium">
                                Needs Category
                              </span>
                            )}
                            {!product.is_active && (
                              <span className="rounded-full bg-stone-200 text-stone-700 px-2 py-0.5 text-[10px] font-medium">
                                Hidden
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#8A6D3B]">
                            {(product.category_id &&
                              catMap.get(product.category_id)) ||
                              "Unclassified"}{" "}
                            · {product.design_code} ·{" "}
                            {product.gender === "Both" ? "Unisex" : product.gender}{" "}
                            · {product.images.length} media item(s)
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        <button
                          type="button"
                          title={
                            product.is_featured
                              ? "Remove from Featured"
                              : "Mark Featured"
                          }
                          onClick={() =>
                            toggleProductField(product.id, {
                              is_featured: !product.is_featured,
                            })
                          }
                          className={`rounded-lg border p-2 transition-colors ${
                            product.is_featured
                              ? "bg-[#641E2B] border-[#641E2B] text-[#DFCA9F]"
                              : "border-[#B79555]/30 text-[#8A6D3B] hover:bg-[#FAF8F3]"
                          }`}
                        >
                          <Sparkles className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          title={
                            product.is_active
                              ? "Hide from public"
                              : "Make visible"
                          }
                          onClick={() =>
                            toggleProductField(product.id, {
                              is_active: !product.is_active,
                            })
                          }
                          className="rounded-lg border border-[#B79555]/30 p-2 text-[#282522] hover:bg-[#FAF8F3]"
                        >
                          {product.is_active ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-stone-400" />
                          )}
                        </button>

                        <button
                          type="button"
                          title="Edit product"
                          onClick={() => openAdminEdit(product)}
                          className="rounded-lg border border-[#B79555]/30 px-3 py-2 text-xs font-medium text-[#641E2B] hover:bg-[#FAF8F3] inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>

                        <button
                          type="button"
                          title="Delete product"
                          onClick={() => deleteProduct(product.id, product.name)}
                          className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="pt-3 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void fetchProducts(products.length, true)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#B79555]/45 bg-[#FAF8F3] px-5 py-2 text-xs font-medium text-[#641E2B] hover:bg-white disabled:opacity-50"
                    >
                      {loadingMore && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Load More ({totalMatched - products.length} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
