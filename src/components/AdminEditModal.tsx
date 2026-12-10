"use client";

import React, { useEffect, useState } from "react";
import { Film, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { prepareImageForUpload } from "@/lib/client-image";
import { resolveGenderForCategory } from "@/lib/category-rules";
import type { GenderType, MediaType } from "@/lib/types";
import { useCatalogue } from "./CatalogueProvider";

export function AdminEditModal() {
  const {
    snapshot,
    isAdmin,
    editingProduct,
    closeAdminEdit,
    refreshCatalogue,
  } = useCatalogue();

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [subcategoryId, setSubcategoryId] = useState<string>("");
  const [productTypeId, setProductTypeId] = useState<string>("");
  const [gender, setGender] = useState<GenderType>("Ladies");
  const [description, setDescription] = useState("");
  const [designCode, setDesignCode] = useState("");
  const [purity, setPurity] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [metalColor, setMetalColor] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<
    Array<{
      image_url: string;
      storage_path: string;
      thumbnail_url: string;
      media_type?: MediaType;
      poster_url?: string;
      width: number;
      height: number;
    }>
  >([]);
  const [saving, setSaving] = useState(false);
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editingProduct) return;
    setName(editingProduct.name);
    setCategoryId(editingProduct.category_id || "");
    setSubcategoryId(editingProduct.subcategory_id || "");
    setProductTypeId(editingProduct.product_type_id || "");
    setGender(editingProduct.gender);
    setDescription(editingProduct.description);
    setDesignCode(editingProduct.design_code);
    setPurity(editingProduct.purity || "");
    setWeightGrams(editingProduct.weight_grams || "");
    setMetalColor(editingProduct.metal_color || "");
    setIsFeatured(editingProduct.is_featured);
    setIsActive(editingProduct.is_active);
    setImages(
      editingProduct.images.map((img) => ({
        image_url: img.image_url,
        storage_path: img.storage_path,
        thumbnail_url: img.thumbnail_url,
        media_type: img.media_type || "image",
        poster_url: img.poster_url || "",
        width: img.width,
        height: img.height,
      }))
    );
    setError("");
  }, [editingProduct]);

  if (!isAdmin || !editingProduct) return null;

  const selectedCategory = snapshot.categories.find((c) => c.id === categoryId);
  const availableSubs = snapshot.subcategories.filter(
    (s) => s.category_id === categoryId
  );
  const availableTypes = snapshot.product_types.filter(
    (t) =>
      t.category_id === categoryId &&
      (!subcategoryId || !t.subcategory_id || t.subcategory_id === subcategoryId)
  );

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    setSubcategoryId("");
    setProductTypeId("");
    const cat = snapshot.categories.find((c) => c.id === nextCatId);
    setGender(resolveGenderForCategory(cat, gender));
  };

  const handleAddImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingExtra(true);
    setError("");
    try {
      const uploaded: typeof images = [];
      for (const f of files) {
        const isVideo =
          f.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(f.name);
        const prepared = isVideo
          ? { file: f, width: 1080, height: 1080 }
          : await prepareImageForUpload(f);
        const fd = new FormData();
        fd.append("file", prepared.file);
        fd.append("folder", "products");
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (!res.ok) throw new Error("Failed to upload media.");
        const data = (await res.json()) as {
          image_url: string;
          storage_path: string;
        };
        const firstImg = images.find((im) => im.media_type !== "video")?.image_url || "";
        uploaded.push({
          image_url: data.image_url,
          storage_path: data.storage_path,
          thumbnail_url: isVideo ? firstImg || data.image_url : data.image_url,
          media_type: isVideo ? "video" : "image",
          poster_url: isVideo ? firstImg : "",
          width: prepared.width,
          height: prepared.height,
        });
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingExtra(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Product name cannot be empty.");
      return;
    }
    if (images.length === 0) {
      setError("Keep at least one image on the product.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/products/${editingProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category_id: categoryId || null,
          subcategory_id: subcategoryId || null,
          product_type_id: productTypeId || null,
          gender,
          description: description.trim(),
          design_code: designCode.trim(),
          purity: purity.trim(),
          weight_grams: weightGrams.trim(),
          metal_color: metalColor.trim(),
          is_featured: isFeatured,
          is_active: isActive,
          is_unclassified: !categoryId,
          images,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to save changes.");
      }
      await refreshCatalogue();
      closeAdminEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5"
      onClick={closeAdminEdit}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white border border-[#B79555]/40 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#FAF8F3] border-b border-[#B79555]/25">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#641E2B]">
              Edit Jewellery Design
            </h3>
            <p className="text-xs text-[#282522]/60">
              Update name, category classification, gender, or photos
            </p>
          </div>
          <button
            type="button"
            onClick={closeAdminEdit}
            className="h-8 w-8 inline-flex items-center justify-center rounded-full hover:bg-white text-[#641E2B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Product Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Design Code
              </label>
              <input
                type="text"
                value={designCode}
                onChange={(e) => setDesignCode(e.target.value)}
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Primary Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm bg-white focus:border-[#641E2B] focus:outline-none"
              >
                <option value="">Unclassified (Review Queue)</option>
                {snapshot.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                    {cat.fixed_gender ? ` (${cat.fixed_gender} Only)` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Gender Classification
              </label>
              <select
                value={gender}
                disabled={Boolean(selectedCategory?.fixed_gender)}
                onChange={(e) => setGender(e.target.value as GenderType)}
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm bg-white disabled:bg-[#FAF8F3] focus:border-[#641E2B] focus:outline-none"
              >
                {(
                  selectedCategory?.allowed_genders ?? [
                    "Ladies",
                    "Gents",
                    "Both",
                  ]
                ).map((g) => (
                  <option key={g} value={g}>
                    {g === "Both" ? "Both (Ladies & Gents)" : g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Subcategory
              </label>
              <select
                value={subcategoryId}
                onChange={(e) => {
                  setSubcategoryId(e.target.value);
                  setProductTypeId("");
                }}
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm bg-white focus:border-[#641E2B] focus:outline-none"
              >
                <option value="">None</option>
                {availableSubs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Product Type
              </label>
              <select
                value={productTypeId}
                onChange={(e) => setProductTypeId(e.target.value)}
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm bg-white focus:border-[#641E2B] focus:outline-none"
              >
                <option value="">None</option>
                {availableTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Gold Purity
              </label>
              <input
                type="text"
                value={purity}
                onChange={(e) => setPurity(e.target.value)}
                placeholder="e.g., 22KT (916)"
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Approx. Weight
              </label>
              <input
                type="text"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="e.g., 11.80 g"
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Metal Color
              </label>
              <input
                type="text"
                value={metalColor}
                onChange={(e) => setMetalColor(e.target.value)}
                placeholder="e.g., Yellow Gold"
                className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#282522] mb-1">
              Short Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#B79555]/40 px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
            />
          </div>

          {/* Media Manager */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-[#282522]">
                Design Photos &amp; Videos ({images.length})
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-lg border border-[#B79555]/45 bg-[#FAF8F3] px-3 py-1.5 text-xs font-medium text-[#641E2B] hover:bg-[#641E2B] hover:text-white transition-colors">
                {uploadingExtra ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                Add Photos / Video
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  multiple
                  onChange={handleAddImages}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {images.map((img, i) => (
                <div
                  key={`${img.image_url}-${i}`}
                  className="relative h-20 w-20 rounded-xl border border-[#B79555]/30 overflow-hidden bg-[#FAF8F3] flex items-center justify-center"
                >
                  {img.media_type === "video" ? (
                    <div className="flex flex-col items-center justify-center text-[#641E2B]">
                      <Film className="w-5 h-5" />
                      <span className="text-[9px] font-semibold uppercase">
                        Video
                      </span>
                    </div>
                  ) : (
                    <img
                      src={img.image_url}
                      alt=""
                      className="w-full h-full object-contain p-1"
                    />
                  )}
                  {images.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="absolute top-1 right-1 h-5 w-5 rounded-full bg-red-600 text-white flex items-center justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#282522] cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-[#641E2B] h-4 w-4"
              />
              Featured on Homepage
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#282522] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#641E2B] h-4 w-4"
              />
              Visible to Public Visitors
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-4 bg-[#FAF8F3] border-t border-[#B79555]/25">
          <button
            type="button"
            onClick={closeAdminEdit}
            className="rounded-xl border border-[#B79555]/40 bg-white px-4 py-2 text-xs font-medium text-[#282522]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#641E2B] px-5 py-2 text-xs font-medium text-[#FAF8F3] hover:bg-[#4A141F] disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
