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
import { GripVertical, Loader2, Save } from "lucide-react";
import type { Product, ProductPageResult } from "@/lib/types";

function SortableRow({
  product,
  categoryName,
  index,
}: {
  product: Product;
  categoryName: string;
  index: number;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 rounded-xl border bg-white p-2.5 sm:p-3 transition-shadow ${
        isDragging
          ? "border-[#641E2B] shadow-xl ring-2 ring-[#641E2B]/20"
          : "border-[#B79555]/25"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${product.name}`}
        className="touch-none cursor-grab active:cursor-grabbing p-1.5 text-[#8A6D3B] hover:text-[#641E2B]"
      >
        <GripVertical className="w-5 h-5" />
      </button>

      <span className="w-7 text-center text-xs font-semibold text-[#8A6D3B]">
        #{index + 1}
      </span>

      <div className="h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-[#FAF8F3] border border-[#B79555]/20">
        {product.images[0] && (
          <img
            src={product.images[0].thumbnail_url || product.images[0].image_url}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-contain p-1"
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-display text-sm font-medium text-[#282522] truncate">
          {product.name}
        </p>
        <p className="text-[11px] text-[#8A6D3B]">
          {categoryName} · {product.design_code} ·{" "}
          {product.gender === "Both" ? "Unisex" : product.gender}
        </p>
      </div>
    </div>
  );
}

export function AdminSortableProducts({
  categories,
  catalogueRevision,
  onSaved,
}: {
  categories: Array<{ id: string; name: string }>;
  catalogueRevision: number;
  onSaved: () => Promise<void>;
}) {
  const [items, setItems] = useState<Product[]>([]);
  const [filterCatId, setFilterCatId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const sp = new URLSearchParams({ admin: "1", limit: "100", offset: "0" });
    if (filterCatId) sp.set("category_id", filterCatId);

    fetch(`/api/products?${sp.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<ProductPageResult>) : null))
      .then((data) => {
        if (!cancelled && data) {
          setItems(data.products);
          setDirty(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filterCatId, catalogueRevision]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } })
  );

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setItems((prev) => {
      const oldIndex = prev.findIndex((p) => p.id === active.id);
      const newIndex = prev.findIndex((p) => p.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
    setDirty(true);
  };

  const handleSaveOrder = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/products/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: items.map((i) => i.id) }),
      });
      if (res.ok) {
        setDirty(false);
        await onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#B79555]/30 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#282522]">
            Drag &amp; Drop Arrangement
          </h2>
          <p className="text-xs text-[#282522]/65">
            Drag handles to set the exact curated display order across the
            catalogue.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={filterCatId}
            onChange={(e) => setFilterCatId(e.target.value)}
            className="rounded-xl border border-[#B79555]/40 bg-white px-3 py-2 text-xs font-medium text-[#282522]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!dirty || saving}
            onClick={handleSaveOrder}
            className="inline-flex items-center gap-2 rounded-xl bg-[#641E2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#4A141F] disabled:opacity-45"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {dirty ? "Save Order" : "Order Saved"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10 gap-2 text-xs text-[#8A6D3B]">
          <Loader2 className="w-4 h-4 animate-spin text-[#641E2B]" />
          Loading sortable products...
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {items.map((product, idx) => (
                <SortableRow
                  key={product.id}
                  product={product}
                  categoryName={
                    (product.category_id && catMap.get(product.category_id)) ||
                    "Unclassified"
                  }
                  index={idx}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
