"use client";

import React, { useState } from "react";
import { Phone } from "lucide-react";
import type { Product } from "@/lib/types";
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

  const handlePrimaryWhatsAppClick = () => {
    if (contacts.length === 2) {
      setShowNumberPicker((prev) => !prev);
      return;
    }
    openWhatsApp(contacts[0]?.number);
  };

  const radius = compact ? "rounded-xl" : "rounded-2xl";
  const padY = compact ? "py-3 px-4" : "py-3.5 px-5";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handlePrimaryWhatsAppClick}
        className={`w-full inline-flex items-center justify-center gap-2 ${radius} bg-[#166534] hover:bg-[#14532D] ${padY} text-sm font-medium text-white transition-all shadow-sm`}
      >
        <WhatsAppIcon className="w-[18px] h-[18px] shrink-0" />
        <span>
          {contacts.length === 0
            ? "Share on WhatsApp"
            : "Enquire on WhatsApp"}
        </span>
      </button>

      {contacts.length === 2 && showNumberPicker && (
        <div className="rounded-xl border border-[#16A34A]/25 bg-[#F0FDF4] p-3 space-y-2 animate-fadeIn">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#166534]">
            Choose WhatsApp Desk to Send Specifications
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {contacts.map((c) => (
              <button
                key={c.id || c.number}
                type="button"
                onClick={() => openWhatsApp(c.number)}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#16A34A]/30 bg-white hover:bg-[#DCFCE7]/50 px-3 py-2 text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#166534] truncate">
                    {c.label}
                  </p>
                  <p className="text-[11px] text-[#15803D]">
                    {formatWhatsAppDisplay(c.number)}
                  </p>
                </div>
                <Phone className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
