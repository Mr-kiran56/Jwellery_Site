"use client";

import React, { useMemo, useState } from "react";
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
  LogOut,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCatalogue } from "@/components/CatalogueProvider";
import { AdminBannersPanel } from "./AdminBannersPanel";
import { AdminCategoriesPanel } from "./AdminCategoriesPanel";
import { AdminLoginCard } from "./AdminLoginCard";
import { AdminSortableProducts } from "./AdminSortableProducts";
import { AdminUploadPanel } from "./AdminUploadPanel";

type AdminTab = "manage" | "upload" | "arrange" | "categories" | "banners";

export function AdminDashboard({
  supabaseEnabled,
}: {
  supabaseEnabled: boolean;
}) {
  const {
    snapshot,
    isAdmin,
    setIsAdmin,
    refreshCatalogue,
    openAdminEdit,
    openProductViewer,
  } = useCatalogue();

  const [activeTab, setActiveTab] = useState<AdminTab>("manage");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "unclassified" | "hidden" | "featured"
  >("all");
  const [filterCatId, setFilterCatId] = useState("");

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

  const unclassifiedCount = useMemo(
    () => snapshot.products.filter((p) => p.is_unclassified || !p.category_id).length,
    [snapshot.products]
  );

  const recentUploads = useMemo(
    () =>
      [...snapshot.products]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 6),
    [snapshot.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.products.filter((p) => {
      if (filterMode === "unclassified" && !p.is_unclassified && p.category_id)
        return false;
      if (filterMode === "hidden" && p.is_active) return false;
      if (filterMode === "featured" && !p.is_featured) return false;
      if (filterCatId && p.category_id !== filterCatId) return false;
      if (q) {
        const hay = `${p.name} ${p.design_code} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.products, filterMode, filterCatId, search]);

  if (!isAdmin) {
    return (
      <AdminLoginCard
        onSuccess={handleLoginSuccess}
        supabaseEnabled={supabaseEnabled}
      />
    );
  }

  const catMap = new Map(snapshot.categories.map((c) => [c.id, c.name]));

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
              {snapshot.mode === "supabase" ? "Supabase Live" : "Local Storage Mode"}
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
            {snapshot.products.length}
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
          products={snapshot.products}
          categories={snapshot.categories}
          onSaved={refreshCatalogue}
        />
      )}

      {activeTab === "categories" && (
        <AdminCategoriesPanel onChanged={refreshCatalogue} />
      )}

      {activeTab === "banners" && (
        <AdminBannersPanel onChanged={refreshCatalogue} />
      )}

      {activeTab === "manage" && (
        <div className="space-y-6">
          {/* Recent Uploads Strip */}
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
                        src={item.images[0].image_url}
                        alt={item.name}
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

            {/* Responsive Product Management List */}
            <div className="divide-y divide-[#FAF8F3]">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                >
                  <div
                    onClick={() => openProductViewer(product, 0)}
                    className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="h-14 w-14 shrink-0 rounded-xl overflow-hidden bg-[#FAF8F3] border border-[#B79555]/25">
                      {product.images[0] && (
                        <img
                          src={product.images[0].image_url}
                          alt={product.name}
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
                        {(product.category_id && catMap.get(product.category_id)) ||
                          "Unclassified"}{" "}
                        · {product.design_code} ·{" "}
                        {product.gender === "Both" ? "Unisex" : product.gender} ·{" "}
                        {product.images.length} image(s)
                      </p>
                    </div>
                  </div>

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
                        product.is_active ? "Hide from public" : "Make visible"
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
          </div>
        </div>
      )}
    </div>
  );
}
