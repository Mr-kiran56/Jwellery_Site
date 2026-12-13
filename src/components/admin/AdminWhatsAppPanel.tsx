"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Phone,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import type { WhatsAppContact } from "@/lib/types";
import {
  formatWhatsAppDisplay,
  normalizeWhatsAppNumber,
} from "@/lib/whatsapp";
import { useCatalogue } from "@/components/CatalogueProvider";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

interface EditableContact {
  id: string;
  label: string;
  number: string;
}

export function AdminWhatsAppPanel({ onSaved }: { onSaved: () => Promise<void> }) {
  const { snapshot } = useCatalogue();
  const [contacts, setContacts] = useState<EditableContact[]>([
    { id: "wa-1", label: "Primary Showroom", number: "" },
  ]);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const existing = snapshot.whatsapp_contacts ?? [];
    if (existing.length > 0) {
      setContacts(
        existing.slice(0, 2).map((c, idx) => ({
          id: c.id || `wa-${idx + 1}`,
          label:
            c.label ||
            (idx === 0 ? "Primary Showroom" : "Secondary Showroom"),
          number: c.number || "",
        }))
      );
    } else {
      setContacts([{ id: "wa-1", label: "Primary Showroom", number: "" }]);
    }
  }, [snapshot.whatsapp_contacts]);

  const handleFieldChange = (
    idx: number,
    field: "label" | "number",
    value: string
  ) => {
    setStatusMessage(null);
    setContacts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleAddSecond = () => {
    setStatusMessage(null);
    setContacts((prev) => {
      if (prev.length >= 2) return prev;
      return [
        ...prev,
        { id: "wa-2", label: "Secondary WhatsApp", number: "" },
      ];
    });
  };

  const handleRemove = (idx: number) => {
    setStatusMessage(null);
    setContacts((prev) => {
      if (prev.length === 1) {
        return [{ id: "wa-1", label: "Primary Showroom", number: "" }];
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const payload: WhatsAppContact[] = [];
      for (let i = 0; i < contacts.length; i++) {
        const raw = contacts[i].number.trim();
        if (!raw) continue;
        const normalized = normalizeWhatsAppNumber(raw);
        if (normalized.length < 8 || normalized.length > 15) {
          throw new Error(
            `Number ${i + 1} ("${raw}") is invalid. Enter a 10-digit mobile number or include country code (e.g., +91 9876543210).`
          );
        }
        payload.push({
          id: contacts[i].id || `wa-${payload.length + 1}`,
          label:
            contacts[i].label.trim() ||
            (payload.length === 0 ? "Primary Showroom" : "Secondary Showroom"),
          number: normalized,
        });
      }

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp_contacts: payload }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        whatsapp_contacts?: WhatsAppContact[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "Failed to save WhatsApp settings.");
      }

      await onSaved();
      setStatusMessage({
        type: "success",
        text:
          payload.length === 0
            ? "Saved. Direct shop numbers cleared — users can still share design links on WhatsApp."
            : `Saved ${payload.length} WhatsApp ${
                payload.length === 1 ? "number" : "numbers"
              } cleanly. Visitors can now message you directly from every item.`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not save WhatsApp settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const activeSaved = (snapshot.whatsapp_contacts ?? []).filter((c) => c.number);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-2xl bg-white border border-[#B79555]/25 p-5 sm:p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#B79555]/15">
          <div>
            <div className="inline-flex items-center gap-2 text-[#166534] bg-[#DCFCE7]/70 border border-[#16A34A]/20 rounded-full px-3 py-1 text-[11px] font-medium mb-2">
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              100% Free Click-to-Chat (No API Needed)
            </div>
            <h2 className="font-display text-xl font-semibold text-[#282522]">
              WhatsApp Enquiry Numbers
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#282522]/65">
              Link 1 or 2 WhatsApp numbers. Every jewellery item automatically
              includes an instant WhatsApp enquiry button carrying the
              design&apos;s name, code, purity, weight, image preview URL, and
              product page link.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          {contacts.map((contact, idx) => {
            const previewDigits = contact.number.trim()
              ? normalizeWhatsAppNumber(contact.number)
              : "";
            const isValidLength =
              previewDigits.length >= 8 && previewDigits.length <= 15;

            return (
              <div
                key={contact.id || idx}
                className="rounded-xl border border-[#B79555]/30 bg-[#FAF8F3]/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#641E2B]">
                    <Phone className="w-3.5 h-3.5 text-[#B79555]" />
                    WhatsApp Number {idx + 1}{" "}
                    {idx === 0 ? "(Primary)" : "(Optional 2nd)"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#641E2B]/80 hover:text-red-700 hover:bg-red-50 transition-colors"
                    title="Clear or remove this number"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {contacts.length > 1 ? "Remove" : "Clear"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-[#282522]/70 mb-1">
                      Label shown to visitors
                    </label>
                    <input
                      type="text"
                      value={contact.label}
                      onChange={(e) =>
                        handleFieldChange(idx, "label", e.target.value)
                      }
                      maxLength={36}
                      placeholder={
                        idx === 0
                          ? "e.g., Main Showroom"
                          : "e.g., Custom Design Desk"
                      }
                      className="w-full rounded-xl border border-[#B79555]/35 bg-white px-3.5 py-2.5 text-sm text-[#282522] outline-none focus:border-[#641E2B]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-[#282522]/70 mb-1">
                      WhatsApp Mobile Number
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={contact.number}
                      onChange={(e) =>
                        handleFieldChange(idx, "number", e.target.value)
                      }
                      placeholder="e.g., 9876543210 or +91 9876543210"
                      className="w-full rounded-xl border border-[#B79555]/35 bg-white px-3.5 py-2.5 text-sm text-[#282522] outline-none focus:border-[#641E2B]"
                    />
                  </div>
                </div>

                {previewDigits && (
                  <p
                    className={`text-[11px] ${
                      isValidLength ? "text-[#166534]" : "text-amber-700"
                    }`}
                  >
                    {isValidLength
                      ? `WhatsApp chat link target: ${formatWhatsAppDisplay(
                          previewDigits
                        )} (wa.me/${previewDigits})`
                      : "Enter 10 digits (auto-adds +91) or full international digits (8–15 digits)."}
                  </p>
                )}
              </div>
            );
          })}

          {contacts.length < 2 && (
            <button
              type="button"
              onClick={handleAddSecond}
              className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#B79555]/60 bg-[#FAF8F3]/40 hover:bg-[#FAF8F3] px-4 py-2.5 text-xs font-medium text-[#641E2B] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add 2nd WhatsApp Number
            </button>
          )}

          {statusMessage && (
            <div
              className={`rounded-xl px-4 py-3 text-xs flex items-start gap-2 border ${
                statusMessage.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {statusMessage.type === "success" && (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[#282522]/60">
              Changes apply instantly to all items, quick view &amp; wishlist.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#641E2B] hover:bg-[#4A141F] disabled:opacity-60 px-5 py-2.5 text-sm font-medium text-[#FAF8F3] shadow-sm transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving ? "Saving..." : "Save WhatsApp Settings"}
            </button>
          </div>
        </form>
      </div>

      {/* Live Preview Panel */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-white border border-[#B79555]/25 p-5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A6D3B]">
            Currently Live on Website
          </p>
          {activeSaved.length === 0 ? (
            <p className="mt-2 text-xs text-[#282522]/70 leading-relaxed">
              No shop WhatsApp number linked yet. Customers currently see a{" "}
              <strong>Share on WhatsApp / Share Design</strong> button to share
              designs directly with family or contacts.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {activeSaved.map((c, idx) => (
                <div
                  key={c.id || idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#16A34A]/20 bg-[#F0FDF4] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#166534]">
                      {c.label}
                    </p>
                    <p className="text-xs text-[#15803D]">
                      {formatWhatsAppDisplay(c.number)}
                    </p>
                  </div>
                  <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full bg-white text-[#166534] border border-[#16A34A]/25">
                    Active
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#B79555]/25 bg-[#FAF8F3] p-5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#641E2B]">
            Sample WhatsApp Message Preview
          </p>
          <p className="mt-1 text-[11px] text-[#282522]/60">
            Sent automatically when a visitor clicks{" "}
            <strong>Enquire on WhatsApp</strong> on an item:
          </p>
          <div className="mt-3 rounded-xl bg-[#E7F8EE] border border-[#16A34A]/20 p-3.5 text-xs text-[#1F2937] whitespace-pre-wrap leading-relaxed font-sans shadow-inner">
            {[
              `*${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle}*`,
              `Jewellery Design Enquiry`,
              ``,
              `*Design:* Royal Kundan Peacock Bangle`,
              `*Code:* BN-042`,
              `*Category:* Bangles`,
              `*Subcategory:* Diamond & Stone`,
              `*Gold Purity:* 22KT (916)`,
              `*Approx. Weight:* 24.50 g`,
              `*Designed For:* Ladies`,
              ``,
              `*Image Preview:* https://...r2.dev/products/sample.webp`,
              `*Design Link:* https://yoursite.com/product/...`,
            ].join("\n")}
          </div>
          <p className="mt-2.5 text-[11px] text-[#282522]/60 leading-relaxed">
            Tip: WhatsApp automatically generates an interactive image preview
            card inside chat from the product&apos;s Open Graph metadata link.
          </p>
        </div>
      </div>
    </div>
  );
}
