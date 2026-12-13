"use client";

import React, { useState } from "react";
import { Check, Loader2, Phone, Share2 } from "lucide-react";
import type { Product } from "@/lib/types";
import { shareProductWithPhoto } from "@/lib/share-media";
import {
  buildProductWhatsAppMessage,
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
  toAbsoluteSiteUrl,
} from "@/lib/whatsapp";
import { useCatalogue } from "./CatalogueProvider";
import { WhatsAppIcon } from "./WhatsAppIcon";

export function WhatsAppShareActions({
  product,
  categoryName,
  subcategoryName,
  compact = false,
}: {
  product: Product;
  categoryName?: string;
  subcategoryName?: string;
  compact?: boolean;
}) {
  const { snapshot } = useCatalogue();
  const [showNumberPicker, setShowNumberPicker] = useState(false);
  const [showDirectHint, setShowDirectHint] = useState(false);
  const [enquiringPhoto, setEnquiringPhoto] = useState(false);
  const [sharingPhoto, setSharingPhoto] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<"copied" | "shared" | null>(
    null
  );

  const contacts = (snapshot.whatsapp_contacts ?? []).filter((c) => c.number);

  const buildShareContext = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const productUrl = toAbsoluteSiteUrl(`/product/${product.id}`, origin);
    const message = buildProductWhatsAppMessage({
      product,
      categoryName,
      subcategoryName,
      productUrl,
      origin,
    });
    return { productUrl, message };
  };

  const openWhatsApp = (targetDigits?: string) => {
    const { message } = buildShareContext();
    const url = buildWhatsAppUrl(targetDigits, message);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleEnquireWithPhoto = async (targetDigits?: string) => {
    if (enquiringPhoto) return;
    setEnquiringPhoto(true);
    try {
      // Copy shop number on mobile so user can paste/find contact quickly if unsaved
      if (targetDigits && typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard
          .writeText(formatWhatsAppDisplay(targetDigits))
          .catch(() => {});
      }

      const outcome = await shareProductWithPhoto({
        product,
        categoryName,
        subcategoryName,
        fallbackWhatsAppNumber: targetDigits,
        openWhatsAppIfNoFileShare: true,
      });

      if (outcome === "shared_file" && targetDigits) {
        setShowDirectHint(true);
      }
    } finally {
      setEnquiringPhoto(false);
    }
  };

  const handlePrimaryWhatsAppClick = async () => {
    if (contacts.length === 2) {
      setShowNumberPicker((prev) => !prev);
      return;
    }
    await handleEnquireWithPhoto(contacts[0]?.number);
  };

  const handlePhotoShare = async () => {
    if (sharingPhoto) return;
    setSharingPhoto(true);
    try {
      const outcome = await shareProductWithPhoto({
        product,
        categoryName,
        subcategoryName,
        fallbackWhatsAppNumber: contacts[0]?.number,
      });
      if (outcome === "copied") {
        setShareFeedback("copied");
        setTimeout(() => setShareFeedback(null), 2200);
      } else if (outcome === "shared_file" || outcome === "shared_link") {
        setShareFeedback("shared");
        setTimeout(() => setShareFeedback(null), 2000);
      }
    } finally {
      setSharingPhoto(false);
    }
  };

  const radius = compact ? "rounded-xl" : "rounded-2xl";
  const padY = compact ? "py-3 px-4" : "py-3.5 px-5";

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handlePrimaryWhatsAppClick}
          disabled={enquiringPhoto}
          className={`w-full inline-flex items-center justify-center gap-2 ${radius} bg-[#166534] hover:bg-[#14532D] disabled:opacity-70 ${padY} text-sm font-medium text-white transition-all shadow-sm`}
        >
          {enquiringPhoto ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <WhatsAppIcon className="w-[18px] h-[18px] shrink-0" />
          )}
          <span>
            {enquiringPhoto
              ? "Attaching Photo..."
              : contacts.length === 0
              ? "Share on WhatsApp"
              : "Enquire on WhatsApp"}
          </span>
        </button>

        <button
          type="button"
          onClick={handlePhotoShare}
          disabled={sharingPhoto}
          className={`w-full inline-flex items-center justify-center gap-2 ${radius} border border-[#B79555]/45 bg-[#FAF8F3] hover:bg-[#F3EEE2] disabled:opacity-60 ${padY} text-sm font-medium text-[#282522] transition-all`}
          title="On mobile, attaches the actual design photo + details to WhatsApp"
        >
          {sharingPhoto ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#641E2B] shrink-0" />
              <span>Preparing Photo...</span>
            </>
          ) : shareFeedback === "copied" ? (
            <>
              <Check className="w-4 h-4 text-[#166534] shrink-0" />
              <span className="text-[#166534]">Specs &amp; Link Copied</span>
            </>
          ) : shareFeedback === "shared" ? (
            <>
              <Check className="w-4 h-4 text-[#166534] shrink-0" />
              <span className="text-[#166534]">Shared!</span>
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4 text-[#641E2B] shrink-0" />
              <span>Share Photo + Specs</span>
            </>
          )}
        </button>
      </div>

      {contacts.length === 1 && showDirectHint && (
        <div className="rounded-xl border border-[#16A34A]/25 bg-[#F0FDF4] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 animate-fadeIn">
          <p className="text-[11px] text-[#166534]">
            Number not saved in WhatsApp? Send directly to{" "}
            <span className="font-semibold">
              {formatWhatsAppDisplay(contacts[0].number)}
            </span>
          </p>
          <button
            type="button"
            onClick={() => openWhatsApp(contacts[0].number)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] px-3 py-1.5 text-[11px] font-medium text-white transition-colors"
          >
            <Phone className="w-3 h-3" />
            Direct Chat
          </button>
        </div>
      )}

      {contacts.length === 2 && showNumberPicker && (
        <div className="rounded-xl border border-[#16A34A]/25 bg-[#F0FDF4] p-3 space-y-2.5 animate-fadeIn">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#166534]">
            Choose WhatsApp Desk (Attaches Photo on Mobile)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {contacts.map((c) => (
              <div
                key={c.id || c.number}
                className="rounded-xl border border-[#16A34A]/30 bg-white p-2.5 space-y-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#166534] truncate">
                    {c.label}
                  </p>
                  <p className="text-[11px] text-[#15803D]">
                    {formatWhatsAppDisplay(c.number)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={enquiringPhoto}
                    onClick={() => handleEnquireWithPhoto(c.number)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                    Photo + Specs
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsApp(c.number)}
                    title="Open chat directly without saving contact"
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#16A34A]/35 bg-[#F0FDF4] hover:bg-[#DCFCE7] px-2.5 py-1.5 text-[11px] font-medium text-[#166534] transition-colors"
                  >
                    <Phone className="w-3 h-3" />
                    Chat
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
