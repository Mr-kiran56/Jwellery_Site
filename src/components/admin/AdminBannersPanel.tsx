"use client";

import React, { useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Loader2,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { prepareImageForUpload } from "@/lib/client-image";
import type { HeroBanner } from "@/lib/types";
import { useCatalogue } from "@/components/CatalogueProvider";

function SortableBannerRow({
  banner,
  onToggleActive,
  onDelete,
  onEdit,
}: {
  banner: HeroBanner;
  onToggleActive: (b: HeroBanner) => void;
  onDelete: (b: HeroBanner) => void;
  onEdit: (b: HeroBanner) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: banner.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border bg-white p-3 ${
        isDragging
          ? "border-[#641E2B] shadow-xl"
          : "border-[#B79555]/30"
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag banner"
          className="touch-none cursor-grab active:cursor-grabbing p-1.5 text-[#8A6D3B] hover:text-[#641E2B]"
        >
          <GripVertical className="w-5 h-5" />
        </button>

        <div className="h-16 w-24 shrink-0 rounded-lg overflow-hidden bg-[#241015] border border-[#B79555]/25">
          <img
            src={banner.image_url}
            alt={banner.title}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="font-display text-sm font-semibold text-[#282522] truncate">
              {banner.title}
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                banner.is_active
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-stone-100 text-stone-600"
              }`}
            >
              {banner.is_active ? "Active" : "Disabled"}
            </span>
          </div>
          <p className="text-xs text-[#282522]/65 truncate">{banner.subtitle}</p>
          <p className="text-[10px] text-[#8A6D3B] mt-0.5">
            {banner.width}×{banner.height} ({banner.orientation}) · Link:{" "}
            {banner.link_url}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 self-end sm:self-center">
        <button
          type="button"
          title={banner.is_active ? "Disable banner" : "Enable banner"}
          onClick={() => onToggleActive(banner)}
          className="rounded-lg border border-[#B79555]/30 p-2 text-[#641E2B] hover:bg-[#FAF8F3]"
        >
          {banner.is_active ? (
            <Eye className="w-4 h-4" />
          ) : (
            <EyeOff className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          title="Edit banner"
          onClick={() => onEdit(banner)}
          className="rounded-lg border border-[#B79555]/30 p-2 text-[#282522] hover:bg-[#FAF8F3]"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Delete banner"
          onClick={() => onDelete(banner)}
          className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function AdminBannersPanel({
  onChanged,
}: {
  onChanged: () => Promise<void>;
}) {
  const { snapshot } = useCatalogue();
  const [banners, setBanners] = useState<HeroBanner[]>(snapshot.hero_banners);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Explore Collection");
  const [linkUrl, setLinkUrl] = useState("/catalogue");
  const [focalPoint, setFocalPoint] = useState("center");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dims, setDims] = useState({ width: 1200, height: 600 });
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirtyOrder, setDirtyOrder] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setBanners(snapshot.hero_banners);
    setDirtyOrder(false);
  }, [snapshot.hero_banners]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } })
  );

  const resetForm = () => {
    setEditingBannerId(null);
    setTitle("");
    setSubtitle("");
    setCtaLabel("Explore Collection");
    setLinkUrl("/catalogue");
    setFocalPoint("center");
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setError("");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const prepared = await prepareImageForUpload(f, 1800);
    setSelectedFile(prepared.file);
    setDims({ width: prepared.width, height: prepared.height });
    setPreviewUrl(prepared.previewUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Banner title is required.");
      return;
    }
    if (!editingBannerId && !selectedFile) {
      setError("Please select a banner image.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      let imagePayload:
        | { image_url: string; storage_path: string; width: number; height: number }
        | undefined;

      if (selectedFile) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append("folder", "banners");
        const upRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (!upRes.ok) throw new Error("Banner image upload failed.");
        const upData = (await upRes.json()) as {
          image_url: string;
          storage_path: string;
        };
        imagePayload = {
          image_url: upData.image_url,
          storage_path: upData.storage_path,
          width: dims.width,
          height: dims.height,
        };
      }

      if (editingBannerId) {
        const res = await fetch(`/api/banners/${editingBannerId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            subtitle: subtitle.trim(),
            cta_label: ctaLabel.trim() || "Explore Collection",
            link_url: linkUrl.trim() || "/catalogue",
            focal_point: focalPoint,
            ...(imagePayload || {}),
          }),
        });
        if (!res.ok) throw new Error("Failed to update banner.");
      } else {
        const res = await fetch("/api/banners", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            subtitle: subtitle.trim(),
            cta_label: ctaLabel.trim() || "Explore Collection",
            link_url: linkUrl.trim() || "/catalogue",
            focal_point: focalPoint,
            is_active: true,
            ...imagePayload!,
          }),
        });
        if (!res.ok) throw new Error("Failed to create banner.");
      }

      resetForm();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Banner save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (b: HeroBanner) => {
    await fetch(`/api/banners/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !b.is_active }),
    });
    await onChanged();
  };

  const handleDelete = async (b: HeroBanner) => {
    if (!window.confirm(`Delete hero banner "${b.title}"?`)) return;
    await fetch(`/api/banners/${b.id}`, { method: "DELETE" });
    await onChanged();
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setBanners((prev) => {
      const oldIdx = prev.findIndex((b) => b.id === active.id);
      const newIdx = prev.findIndex((b) => b.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return prev;
      return arrayMove(prev, oldIdx, newIdx);
    });
    setDirtyOrder(true);
  };

  const saveBannerOrder = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/banners/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: banners.map((b) => b.id) }),
      });
      if (res.ok) {
        setDirtyOrder(false);
        await onChanged();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#B79555]/30 p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#282522]">
              {editingBannerId ? "Edit Hero Banner" : "Add Hero Banner"}
            </h2>
            <p className="text-xs text-[#282522]/65">
              Banners automatically cycle every 3 seconds on the homepage without
              distorting portrait or landscape aspect ratios.
            </p>
          </div>
          {editingBannerId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#641E2B] hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#282522] mb-1">
              Banner Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Bridal Heritage Collection"
              className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#282522] mb-1">
              Subtitle
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short luxury caption"
              className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#282522] mb-1">
              Button Label
            </label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className="w-full rounded-xl border border-[#B79555]/40 px-3.5 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Destination Link
              </label>
              <select
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="w-full rounded-xl border border-[#B79555]/40 bg-white px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              >
                <option value="/catalogue">All Designs</option>
                <option value="/catalogue?gender=Ladies">Ladies</option>
                <option value="/catalogue?gender=Gents">Gents</option>
                {snapshot.categories.map((c) => (
                  <option key={c.id} value={`/category/${c.slug}`}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#282522] mb-1">
                Focal Point
              </label>
              <select
                value={focalPoint}
                onChange={(e) => setFocalPoint(e.target.value)}
                className="w-full rounded-xl border border-[#B79555]/40 bg-white px-3 py-2 text-sm focus:border-[#641E2B] focus:outline-none"
              >
                <option value="center">Center</option>
                <option value="top">Top (Models)</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer rounded-xl border border-[#B79555]/45 bg-[#FAF8F3] px-4 py-2 text-xs font-medium text-[#641E2B] hover:bg-white">
              <ImagePlus className="w-4 h-4" />
              {selectedFile
                ? "Change Image"
                : editingBannerId
                ? "Replace Banner Image"
                : "Choose Banner Image"}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Preview"
                className="h-12 w-20 rounded-lg object-cover border border-[#B79555]/30"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#641E2B] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#4A141F] disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {editingBannerId ? "Update Banner" : "Add Hero Banner"}
          </button>
        </div>
      </form>

      {/* Banner List + Drag & Drop Order */}
      <div className="rounded-2xl bg-white border border-[#B79555]/30 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#282522]">
            Active &amp; Scheduled Banners ({banners.length})
          </h3>
          <button
            type="button"
            disabled={!dirtyOrder || saving}
            onClick={saveBannerOrder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E2B] px-4 py-2 text-xs font-medium text-white disabled:opacity-45"
          >
            <Save className="w-3.5 h-3.5" />
            {dirtyOrder ? "Save Banner Order" : "Order Saved"}
          </button>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={banners.map((b) => b.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2.5">
              {banners.map((banner) => (
                <SortableBannerRow
                  key={banner.id}
                  banner={banner}
                  onToggleActive={handleToggleActive}
                  onDelete={handleDelete}
                  onEdit={(b) => {
                    setEditingBannerId(b.id);
                    setTitle(b.title);
                    setSubtitle(b.subtitle);
                    setCtaLabel(b.cta_label);
                    setLinkUrl(b.link_url);
                    setFocalPoint(b.focal_point);
                  }}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}
