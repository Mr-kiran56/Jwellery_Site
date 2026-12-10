"use client";

import React, { useState } from "react";
import { FolderTree, Plus, Trash2 } from "lucide-react";
import { useCatalogue } from "@/components/CatalogueProvider";

export function AdminCategoriesPanel({
  onChanged,
}: {
  onChanged: () => Promise<void>;
}) {
  const { snapshot } = useCatalogue();
  const [selectedCatId, setSelectedCatId] = useState(
    snapshot.categories[0]?.id || ""
  );
  const [newCatName, setNewCatName] = useState("");
  const [newCatGender, setNewCatGender] = useState<"Both" | "Ladies" | "Gents">(
    "Both"
  );
  const [newCatDesc, setNewCatDesc] = useState("");
  const [subName, setSubName] = useState("");
  const [typeName, setTypeName] = useState("");
  const [typeSubId, setTypeSubId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedCategory = snapshot.categories.find(
    (c) => c.id === selectedCatId
  );
  const subs = snapshot.subcategories.filter(
    (s) => s.category_id === selectedCatId
  );
  const types = snapshot.product_types.filter(
    (t) => t.category_id === selectedCatId
  );

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "category",
          name: newCatName.trim(),
          gender_rule: newCatGender,
          description: newCatDesc.trim(),
        }),
      });
      const data = (await res.json()) as {
        category?: { id: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to add category.");
      }
      setNewCatName("");
      setNewCatDesc("");
      await onChanged();
      if (data.category?.id) setSelectedCatId(data.category.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add category.");
    } finally {
      setBusy(false);
    }
  };

  const addSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !selectedCatId) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "subcategory",
          category_id: selectedCatId,
          name: subName.trim(),
        }),
      });
      if (res.ok) {
        setSubName("");
        await onChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  const addProductType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeName.trim() || !selectedCatId) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "product_type",
          category_id: selectedCatId,
          subcategory_id: typeSubId || null,
          name: typeName.trim(),
        }),
      });
      if (res.ok) {
        setTypeName("");
        await onChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (
    kind: "category" | "subcategory" | "product_type",
    id: string,
    label: string
  ) => {
    const extraWarn =
      kind === "category"
        ? " Products in this category will move to Unclassified."
        : "";
    if (!window.confirm(`Delete ${kind.replace("_", " ")} "${label}"?${extraWarn}`))
      return;
    await fetch(`/api/categories?kind=${kind}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (kind === "category" && selectedCatId === id) {
      setSelectedCatId(snapshot.categories.find((c) => c.id !== id)?.id || "");
    }
    await onChanged();
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Primary Categories (Dynamic — Add / Select / Remove) */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#B79555]/30 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#FAF8F3]">
            <div className="flex items-center gap-2">
              <FolderTree className="w-5 h-5 text-[#641E2B]" />
              <h2 className="font-display text-lg font-semibold text-[#282522]">
                Primary Categories ({snapshot.categories.length})
              </h2>
            </div>
          </div>

          {/* Add New Primary Category */}
          <form
            onSubmit={addCategory}
            className="rounded-xl bg-[#FAF8F3] border border-[#B79555]/30 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-[#641E2B]">
              Add New Primary Category
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name (e.g., Chains, Maang Tikka)..."
                className="flex-1 rounded-lg border border-[#B79555]/40 bg-white px-3 py-2 text-xs focus:border-[#641E2B] focus:outline-none"
              />
              <select
                value={newCatGender}
                onChange={(e) =>
                  setNewCatGender(e.target.value as "Both" | "Ladies" | "Gents")
                }
                className="rounded-lg border border-[#B79555]/40 bg-white px-2.5 py-2 text-xs focus:border-[#641E2B] focus:outline-none"
              >
                <option value="Both">Ladies &amp; Gents</option>
                <option value="Ladies">Ladies Only</option>
                <option value="Gents">Gents Only</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Optional short description..."
                className="flex-1 rounded-lg border border-[#B79555]/40 bg-white px-3 py-1.5 text-xs focus:border-[#641E2B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !newCatName.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#641E2B] px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Category
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
            {snapshot.categories.map((cat) => {
              const count = snapshot.products.filter(
                (p) => p.category_id === cat.id
              ).length;
              const active = cat.id === selectedCatId;
              return (
                <div
                  key={cat.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
                    active
                      ? "bg-[#641E2B] border-[#641E2B] text-[#FAF8F3]"
                      : "bg-[#FAF8F3]/60 border-[#B79555]/25 text-[#282522] hover:border-[#641E2B]/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCatId(cat.id);
                      setTypeSubId("");
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="text-sm font-medium truncate">{cat.name}</div>
                    <div
                      className={`text-[10px] uppercase tracking-wider ${
                        active ? "text-[#DFCA9F]" : "text-[#8A6D3B]"
                      }`}
                    >
                      {cat.fixed_gender
                        ? `${cat.fixed_gender} Only`
                        : cat.allowed_genders.join(" · ")}
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-white text-[#641E2B]"
                      }`}
                    >
                      {count}
                    </span>
                    <button
                      type="button"
                      title={`Delete ${cat.name}`}
                      onClick={() => removeItem("category", cat.id, cat.name)}
                      className={`p-1 rounded-lg transition-colors ${
                        active
                          ? "text-[#DFCA9F] hover:bg-white/15 hover:text-white"
                          : "text-[#282522]/40 hover:text-red-600"
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Dynamic Subcategories & Product Types */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-white border border-[#B79555]/30 p-5 shadow-sm">
            <h3 className="font-display text-lg font-semibold text-[#282522]">
              Subcategories under {selectedCategory?.name || "Selected Category"}
            </h3>

            <form onSubmit={addSubcategory} className="mt-3 flex gap-2">
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder={`Add subcategory for ${selectedCategory?.name || "category"}...`}
                className="flex-1 rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !subName.trim() || !selectedCatId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E2B] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {subs.length === 0 ? (
                <p className="text-xs text-[#282522]/55">
                  No subcategories yet. Add one above.
                </p>
              ) : (
                subs.map((s) => (
                  <div
                    key={s.id}
                    className="inline-flex items-center gap-2 rounded-full border border-[#B79555]/35 bg-[#FAF8F3] px-3.5 py-1.5 text-xs font-medium text-[#282522]"
                  >
                    <span>{s.name}</span>
                    <button
                      type="button"
                      onClick={() => removeItem("subcategory", s.id, s.name)}
                      className="text-[#282522]/45 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#B79555]/30 p-5 shadow-sm">
            <h3 className="font-display text-lg font-semibold text-[#282522]">
              Product Types / Styles under{" "}
              {selectedCategory?.name || "Selected Category"}
            </h3>

            <form
              onSubmit={addProductType}
              className="mt-3 flex flex-col sm:flex-row gap-2"
            >
              <select
                value={typeSubId}
                onChange={(e) => setTypeSubId(e.target.value)}
                className="rounded-xl border border-[#B79555]/40 bg-white px-3 py-2 text-xs focus:border-[#641E2B] focus:outline-none"
              >
                <option value="">Any Subcategory</option>
                {subs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={typeName}
                onChange={(e) => setTypeName(e.target.value)}
                placeholder="Add style type (e.g., Rock Style, Bridal Set)..."
                className="flex-1 rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !typeName.trim() || !selectedCatId}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#641E2B] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {types.length === 0 ? (
                <p className="text-xs text-[#282522]/55">
                  No product types defined yet for this category.
                </p>
              ) : (
                types.map((t) => (
                  <div
                    key={t.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#B79555]/30 bg-white px-3 py-1.5 text-xs text-[#282522]"
                  >
                    <span>{t.name}</span>
                    <button
                      type="button"
                      onClick={() => removeItem("product_type", t.id, t.name)}
                      className="text-[#282522]/45 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
