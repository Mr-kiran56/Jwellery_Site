"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Heart,
  Loader2,
  Phone,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import type { Product, ProductPageResult } from "@/lib/types";
import {
  buildWhatsAppUrl,
  buildWishlistWhatsAppMessage,
  formatWhatsAppDisplay,
} from "@/lib/whatsapp";
import { useCatalogue } from "./CatalogueProvider";
import { FlexImage } from "./FlexImage";
import { WhatsAppIcon } from "./WhatsAppIcon";

export function FavouritesDrawer() {
  const {
    snapshot,
    favouriteIds,
    wishlistToken,
    wishlistExpiresAt,
    toggleFavourite,
    clearFavourites,
    favouritesDrawerOpen,
    setFavouritesDrawerOpen,
  } = useCatalogue();

  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showWaPicker, setShowWaPicker] = useState(false);

  useEffect(() => {
    if (!favouritesDrawerOpen) return;
    if (favouriteIds.length === 0) {
      setSavedProducts([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/products?ids=${encodeURIComponent(favouriteIds.join(","))}`)
      .then((res) => (res.ok ? (res.json() as Promise<ProductPageResult>) : null))
      .then((data) => {
        if (!cancelled && data) {
          setSavedProducts(data.products);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const contacts = (snapshot.whatsapp_contacts ?? []).filter((c) => c.number);

  const sendWishlistWhatsApp = (targetDigits?: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const message = buildWishlistWhatsAppMessage({
      products: savedProducts,
      wishlistToken,
      origin,
    });
    const url = buildWhatsAppUrl(targetDigits, message);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return () => {
      cancelled = true;
    };
  }, [favouritesDrawerOpen, favouriteIds]);

  if (!favouritesDrawerOpen) return null;

  const daysLeft = wishlistExpiresAt
    ? Math.max(
        1,
        Math.ceil((wishlistExpiresAt - Date.now()) / (1000 * 60 * 60 * 24))
      )
    : 7;

  const handleCopySummary = async () => {
    const lines = [
      `Wishlist Token: ${wishlistToken}`,
      ...savedProducts.map(
        (p, i) => `${i + 1}. ${p.name} (${p.design_code})`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const contacts = (snapshot.whatsapp_contacts ?? []).filter((c) => c.number);

  const sendWishlistWhatsApp = (targetDigits?: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const message = buildWishlistWhatsAppMessage({
      products: savedProducts,
      wishlistToken,
      origin,
    });
    const url = buildWhatsAppUrl(targetDigits, message);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={() => setFavouritesDrawerOpen(false)}
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
      />
      <aside className="relative z-10 w-96 max-w-[92vw] bg-[#FAF8F3] h-full flex flex-col shadow-2xl border-l border-[#B79555]/30">
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#B79555]/20">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#641E2B] fill-[#641E2B]" />
            <h2 className="font-display text-lg font-semibold text-[#282522]">
              Your Wishlist ({favouriteIds.length})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close wishlist"
            onClick={() => setFavouritesDrawerOpen(false)}
            className="h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-[#FAF8F3] text-[#641E2B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Device-Only 7-Day Guest Token Banner (No DB, No Login) */}
        <div className="px-4 py-2.5 bg-[#641E2B] text-[#FAF8F3] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-3.5 h-3.5 text-[#DFCA9F] shrink-0" />
            <span className="truncate">
              Token: <strong className="font-mono">{wishlistToken}</strong>
            </span>
          </div>
          <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] text-[#DFCA9F]">
            Saved {daysLeft}d on device
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-[#8A6D3B] gap-2 text-xs">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading saved designs...
            </div>
          ) : savedProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
              <div className="h-14 w-14 rounded-full bg-white border border-[#B79555]/30 flex items-center justify-center text-[#B79555]">
                <Heart className="w-6 h-6" />
              </div>
              <p className="mt-4 font-display text-lg text-[#282522]">
                Your Wishlist Is Empty
              </p>
              <p className="mt-1.5 text-xs text-[#282522]/65">
                Tap the heart icon on any design to keep it saved right on your
                phone for 7 days — no login needed.
              </p>
            </div>
          ) : (
            savedProducts.map((product) => (
              <Link
                key={product.id}
                href={`/product/${product.id}`}
                onClick={() => setFavouritesDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl bg-white p-2.5 border border-[#B79555]/20 hover:border-[#641E2B]/40 cursor-pointer transition-colors"
              >
                <div className="h-16 w-16 shrink-0 rounded-lg overflow-hidden bg-white border border-[#FAF8F3]">
                  <FlexImage
                    src={
                      product.images[0]?.thumbnail_url ||
                      product.images[0]?.image_url ||
                      ""
                    }
                    alt={product.name}
                    width={product.images[0]?.width}
                    height={product.images[0]?.height}
                    mode="thumb"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display text-sm font-medium text-[#282522] truncate">
                    {product.name}
                  </p>
                  <p className="text-[11px] text-[#8A6D3B]">
                    {product.design_code} ·{" "}
                    {product.gender === "Both" ? "Unisex" : product.gender}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove from wishlist"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleFavourite(product.id);
                  }}
                  className="p-2 text-[#282522]/45 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </Link>
            ))
          )}
        </div>

        {savedProducts.length > 0 && (
          <div className="p-4 bg-white border-t border-[#B79555]/20 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                if (contacts.length === 2) {
                  setShowWaPicker((prev) => !prev);
                } else {
                  sendWishlistWhatsApp(contacts[0]?.number);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 px-3 text-xs font-medium text-white transition-colors shadow-sm"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              {contacts.length > 0
                ? "Send Wishlist on WhatsApp"
                : "Share Wishlist on WhatsApp"}
            </button>

            {contacts.length === 2 && showWaPicker && (
              <div className="rounded-xl border border-[#16A34A]/25 bg-[#F0FDF4] p-2.5 space-y-1.5">
                {contacts.map((c) => (
                  <button
                    key={c.id || c.number}
                    type="button"
                    onClick={() => sendWishlistWhatsApp(c.number)}
                    className="w-full flex items-center justify-between rounded-lg border border-[#16A34A]/30 bg-white px-3 py-2 text-left hover:bg-[#DCFCE7]/50"
                  >
                    <div>
                      <p className="text-[11px] font-semibold text-[#166534]">
                        {c.label}
                      </p>
                      <p className="text-[10px] text-[#15803D]">
                        {formatWhatsAppDisplay(c.number)}
                      </p>
                    </div>
                    <Phone className="w-3.5 h-3.5 text-[#166534]" />
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#641E2B] hover:bg-[#4A141F] py-2.5 px-3 text-xs font-medium text-[#FAF8F3] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#DFCA9F]" />
                    Copied Design Codes
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Design Codes
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={clearFavourites}
                className="rounded-xl border border-[#B79555]/40 px-3 py-2.5 text-xs font-medium text-[#641E2B] hover:bg-[#FAF8F3]"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
