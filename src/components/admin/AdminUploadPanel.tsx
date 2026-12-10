"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { prepareImageForUpload, type PreparedImage } from "@/lib/client-image";
import { resolveGenderForCategory } from "@/lib/category-rules";
import type { GenderType, MediaType } from "@/lib/types";
import { useCatalogue } from "@/components/CatalogueProvider";

interface QueuedFile extends PreparedImage {
  id: string;
  suggestedName: string;
  mediaType: MediaType;
}

function cleanNameFromFile(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AdminUploadPanel({
  onUploaded,
}: {
  onUploaded: () => Promise<void>;
}) {
  const { snapshot } = useCatalogue();

  const [uploadMode, setUploadMode] = useState<"per-image" | "multi-image">(
    "per-image"
  );
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [singleProductName, setSingleProductName] = useState("");
  const [categoryId, setCategoryId] = useState(
    snapshot.categories[0]?.id || ""
  );
  const [subcategoryId, setSubcategoryId] = useState("");
  const [productTypeId, setProductTypeId] = useState("");
  const [gender, setGender] = useState<GenderType>("Ladies");
  const [purity, setPurity] = useState("22KT (916)");
  const [weightGrams, setWeightGrams] = useState("");
  const [metalColor, setMetalColor] = useState("Yellow Gold");
  const [description, setDescription] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);

  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const selectedCategory = snapshot.categories.find((c) => c.id === categoryId);
  const availableSubs = snapshot.subcategories.filter(
    (s) => s.category_id === categoryId
  );
  const availableTypes = snapshot.product_types.filter(
    (t) =>
      t.category_id === categoryId &&
      (!subcategoryId || !t.subcategory_id || t.subcategory_id === subcategoryId)
  );

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    setSubcategoryId("");
    setProductTypeId("");
    const cat = snapshot.categories.find((c) => c.id === nextId);
    setGender(resolveGenderForCategory(cat, gender));
  };

  const handleFilesSelected = async (files: File[]) => {
    if (!files.length) return;
    setPreparing(true);
    setError("");
    setSuccessMsg("");
    try {
      const preparedList: QueuedFile[] = [];
      for (const file of files) {
        const isVideo =
          file.type.startsWith("video/") ||
          /\.(mp4|webm|mov)$/i.test(file.name);
        if (isVideo) {
          preparedList.push({
            file,
            previewUrl: URL.createObjectURL(file),
            width: 1080,
            height: 1080,
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            suggestedName: cleanNameFromFile(file.name),
            mediaType: "video",
          });
          // Switch to multi-angle mode automatically when a video is added alongside images
          setUploadMode("multi-image");
          continue;
        }
        if (!file.type.startsWith("image/")) continue;
        const prepared = await prepareImageForUpload(file);
        preparedList.push({
          ...prepared,
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          suggestedName: cleanNameFromFile(file.name),
          mediaType: "image",
        });
      }
      setQueue((prev) => [...prev, ...preparedList]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to prepare selected media."
      );
    } finally {
      setPreparing(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queue.length === 0) {
      setError("Please select at least one jewellery photo or video.");
      return;
    }
    if (uploadMode === "multi-image" && !singleProductName.trim()) {
      setError("Please enter a product name for this multi-angle design.");
      return;
    }

    setUploading(true);
    setError("");
    setSuccessMsg("");

    try {
      const uploadedAssets: Array<{
        image_url: string;
        storage_path: string;
        thumbnail_url: string;
        media_type: MediaType;
        poster_url?: string;
        width: number;
        height: number;
        suggestedName: string;
      }> = [];

      let firstImageUrl = "";
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        setProgressText(
          `Uploading ${item.mediaType === "video" ? "video" : "image"} ${i + 1} of ${queue.length}...`
        );
        const fd = new FormData();
        fd.append("file", item.file);
        fd.append("folder", "products");
        const upRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (!upRes.ok) {
          const d = (await upRes.json()) as { error?: string };
          throw new Error(d.error || `Failed to upload ${item.file.name}`);
        }
        const upData = (await upRes.json()) as {
          image_url: string;
          storage_path: string;
          media_type?: MediaType;
        };
        if (item.mediaType === "image" && !firstImageUrl) {
          firstImageUrl = upData.image_url;
        }
        uploadedAssets.push({
          image_url: upData.image_url,
          storage_path: upData.storage_path,
          thumbnail_url:
            item.mediaType === "video"
              ? firstImageUrl || upData.image_url
              : upData.image_url,
          media_type: item.mediaType,
          poster_url: item.mediaType === "video" ? firstImageUrl : "",
          width: item.width,
          height: item.height,
          suggestedName: item.suggestedName,
        });
      }

      // Ensure video poster uses first uploaded image if image appeared after video
      if (firstImageUrl) {
        for (const a of uploadedAssets) {
          if (a.media_type === "video" && !a.poster_url) {
            a.poster_url = firstImageUrl;
            a.thumbnail_url = firstImageUrl;
          }
        }
      }

      if (uploadMode === "multi-image") {
        setProgressText("Creating multi-angle product...");
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: singleProductName.trim(),
            category_id: categoryId || null,
            subcategory_id: subcategoryId || null,
            product_type_id: productTypeId || null,
            gender,
            purity: purity.trim(),
            weight_grams: weightGrams.trim(),
            metal_color: metalColor.trim(),
            description: description.trim(),
            is_featured: isFeatured,
            is_active: true,
            is_unclassified: !categoryId,
            images: uploadedAssets,
          }),
        });
        if (!res.ok) {
          const d = (await res.json()) as { error?: string };
          throw new Error(d.error || "Failed to save product.");
        }
        setSuccessMsg(
          `Published "${singleProductName.trim()}" with ${uploadedAssets.length} media item(s).`
        );
      } else {
        for (let i = 0; i < uploadedAssets.length; i++) {
          const asset = uploadedAssets[i];
          setProgressText(
            `Publishing design ${i + 1} of ${uploadedAssets.length}...`
          );
          const res = await fetch("/api/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: asset.suggestedName || `Jewellery Design ${i + 1}`,
              category_id: categoryId || null,
              subcategory_id: subcategoryId || null,
              product_type_id: productTypeId || null,
              gender,
              purity: purity.trim(),
              weight_grams: weightGrams.trim(),
              metal_color: metalColor.trim(),
              description: description.trim(),
              is_featured: isFeatured,
              is_active: true,
              is_unclassified: !categoryId,
              images: [asset],
            }),
          });
          if (!res.ok) {
            const d = (await res.json()) as { error?: string };
            throw new Error(d.error || "Failed to publish one of the items.");
          }
        }
        setSuccessMsg(
          `Successfully published ${uploadedAssets.length} designs to the catalogue.`
        );
      }

      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setQueue([]);
      setSingleProductName("");
      setWeightGrams("");
      setDescription("");
      setProgressText("");
      await onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={handlePublish}
      className="rounded-2xl bg-white border border-[#B79555]/30 p-5 sm:p-7 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#FAF8F3] pb-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#282522]">
            Upload Jewellery Designs &amp; Videos
          </h2>
          <p className="text-xs text-[#282522]/65">
            Upload multiple angle photos + an MP4/WebM showcase video together,
            or batch-upload multiple designs at once.
          </p>
        </div>

        {/* Batch Mode Toggle */}
        <div className="inline-flex rounded-xl bg-[#FAF8F3] border border-[#B79555]/30 p-1 text-xs">
          <button
            type="button"
            onClick={() => setUploadMode("per-image")}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
              uploadMode === "per-image"
                ? "bg-[#641E2B] text-white"
                : "text-[#282522]"
            }`}
          >
            1 Product per Image
          </button>
          <button
            type="button"
            onClick={() => setUploadMode("multi-image")}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
              uploadMode === "multi-image"
                ? "bg-[#641E2B] text-white"
                : "text-[#282522]"
            }`}
          >
            1 Product (Angles + Video)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Dropzone */}
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFilesSelected(Array.from(e.dataTransfer.files));
        }}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#B79555]/55 bg-[#FAF8F3]/75 hover:bg-[#FAF8F3] px-6 py-10 text-center cursor-pointer transition-colors"
      >
        {preparing ? (
          <Loader2 className="w-8 h-8 animate-spin text-[#641E2B]" />
        ) : (
          <UploadCloud className="w-9 h-9 text-[#641E2B]" />
        )}
        <p className="mt-3 text-sm font-medium text-[#282522]">
          {preparing
            ? "Preparing selected media..."
            : "Click to choose or drag & drop jewellery photos and MP4/WebM videos"}
        </p>
        <p className="mt-1 text-xs text-[#8A6D3B]">
          Photos: JPG, PNG, WebP · Videos: MP4, WebM, MOV (for multi-angle view)
        </p>
        <input
          type="file"
          accept="image/*,video/mp4,video/webm,video/quicktime"
          multiple
          onChange={(e) =>
            handleFilesSelected(Array.from(e.target.files || []))
          }
          className="hidden"
        />
      </label>

      {/* Selected Media Preview Grid */}
      {queue.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium text-[#641E2B]">
            <span>{queue.length} file(s) ready to publish</span>
            <button
              type="button"
              onClick={() => {
                queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
                setQueue([]);
              }}
              className="text-red-600 hover:underline"
            >
              Clear All
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {queue.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-[#B79555]/30 bg-[#FAF8F3]/50 p-2.5"
              >
                <div className="relative h-16 w-16 shrink-0 rounded-lg overflow-hidden bg-white border border-[#B79555]/20 flex items-center justify-center">
                  {item.mediaType === "video" ? (
                    <div className="flex flex-col items-center justify-center text-[#641E2B]">
                      <Film className="w-6 h-6" />
                      <span className="text-[9px] font-semibold uppercase mt-0.5">
                        Video
                      </span>
                    </div>
                  ) : (
                    <img
                      src={item.previewUrl}
                      alt={item.suggestedName}
                      className="w-full h-full object-contain p-1"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {uploadMode === "per-image" ? (
                    <input
                      type="text"
                      value={item.suggestedName}
                      onChange={(e) =>
                        setQueue((prev) =>
                          prev.map((q) =>
                            q.id === item.id
                              ? { ...q, suggestedName: e.target.value }
                              : q
                          )
                        )
                      }
                      placeholder="Design name"
                      className="w-full rounded-lg border border-[#B79555]/35 bg-white px-2.5 py-1 text-xs text-[#282522] focus:border-[#641E2B] focus:outline-none"
                    />
                  ) : (
                    <p className="text-xs font-medium text-[#282522] truncate">
                      {item.file.name}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-[#8A6D3B]">
                    {item.mediaType === "video"
                      ? `${(item.file.size / (1024 * 1024)).toFixed(1)} MB Video`
                      : `${item.width} × ${item.height} px`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(item.previewUrl);
                    setQueue((prev) => prev.filter((q) => q.id !== item.id));
                  }}
                  className="p-1.5 text-[#282522]/45 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Classification Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {uploadMode === "multi-image" && (
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-[#282522] mb-1">
              Product Name (applies to all selected angles &amp; video)
            </label>
            <input
              type="text"
              value={singleProductName}
              onChange={(e) => setSingleProductName(e.target.value)}
              placeholder="e.g., Arch Solitaire Clasp 18KT Gold Bangle"
              className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Main Category ({snapshot.categories.length})
          </label>
          <select
            value={categoryId}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="w-full rounded-xl border border-[#B79555]/40 bg-white px-3 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
          >
            <option value="">Unclassified (Review Later)</option>
            {snapshot.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {cat.fixed_gender ? ` (${cat.fixed_gender} only)` : ""}
              </option>
            ))}
          </select>
        </div>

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
            className="w-full rounded-xl border border-[#B79555]/40 bg-white px-3 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
          >
            <option value="">Select Subcategory</option>
            {availableSubs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Product Type / Style
          </label>
          <select
            value={productTypeId}
            onChange={(e) => setProductTypeId(e.target.value)}
            className="w-full rounded-xl border border-[#B79555]/40 bg-white px-3 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
          >
            <option value="">Select Style</option>
            {availableTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Gender
          </label>
          <select
            value={gender}
            disabled={Boolean(selectedCategory?.fixed_gender)}
            onChange={(e) => setGender(e.target.value as GenderType)}
            className="w-full rounded-xl border border-[#B79555]/40 bg-white disabled:bg-[#FAF8F3] px-3 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
          >
            {(
              selectedCategory?.allowed_genders ?? ["Ladies", "Gents", "Both"]
            ).map((g) => (
              <option key={g} value={g}>
                {g === "Both" ? "Both (Ladies & Gents)" : g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Indian Jewellery Specs (Purity, Weight, Metal Color — No Pricing) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Gold Purity (Optional)
          </label>
          <input
            type="text"
            value={purity}
            onChange={(e) => setPurity(e.target.value)}
            placeholder="e.g., 22KT (916) or 18KT (750)"
            className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Approx. Weight (Optional)
          </label>
          <input
            type="text"
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value)}
            placeholder="e.g., 14.20 g"
            className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#282522] mb-1">
            Metal Color / Finish (Optional)
          </label>
          <input
            type="text"
            value={metalColor}
            onChange={(e) => setMetalColor(e.target.value)}
            placeholder="e.g., Yellow Gold, Rose Gold, Two-Tone"
            className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#282522] mb-1">
          Optional Short Description
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Brief craftsmanship notes (no pricing required)"
          className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#282522] cursor-pointer">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="h-4 w-4 accent-[#641E2B]"
          />
          Highlight in Featured Jewellery on Homepage
        </label>

        <button
          type="submit"
          disabled={uploading || queue.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#641E2B] px-6 py-3 text-sm font-medium text-[#FAF8F3] hover:bg-[#4A141F] disabled:opacity-55 transition-colors shadow-sm"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{progressText || "Publishing..."}</span>
            </>
          ) : (
            <>
              <ImagePlus className="w-4 h-4" />
              <span>Publish to Showcase</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
