import { BRAND_CONFIG } from "@/config/brand";
import type { Product, WhatsAppContact } from "./types";

/**
 * Normalizes a phone number into digits suitable for wa.me/<digits>.
 * If a 10-digit Indian mobile number (6-9xxxxxxxxx) is given, defaults country code to 91.
 */
export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export function formatWhatsAppDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return "";
  if (clean.length === 12 && clean.startsWith("91")) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`;
  }
  return `+${clean}`;
}

export function sanitizeWhatsAppContacts(
  input: Array<{ id?: string; label?: string; number?: string }>
): WhatsAppContact[] {
  const result: WhatsAppContact[] = [];
  for (let i = 0; i < input.length && result.length < 2; i++) {
    const rawNum = input[i]?.number?.trim() || "";
    if (!rawNum) continue;
    const normalized = normalizeWhatsAppNumber(rawNum);
    if (normalized.length < 8 || normalized.length > 15) {
      throw new Error(
        `WhatsApp number "${rawNum}" looks invalid. Enter 10 digits or include country code (e.g. +91 9876543210).`
      );
    }
    const label =
      input[i]?.label?.trim() ||
      (result.length === 0 ? "Primary WhatsApp" : "Secondary WhatsApp");
    result.push({
      id: input[i]?.id || `wa-${result.length + 1}`,
      label,
      number: normalized,
    });
  }
  return result;
}

export function getPrimaryImageUrl(product: Product): string {
  const img =
    product.images.find((m) => m.media_type !== "video") || product.images[0];
  return img?.image_url || "";
}

export function toAbsoluteSiteUrl(pathOrUrl: string, origin?: string): string {
  if (!pathOrUrl) return "";
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base =
    origin || (typeof window !== "undefined" ? window.location.origin : "");
  return base ? `${base.replace(/\/+$/, "")}${pathOrUrl}` : pathOrUrl;
}

export function buildProductWhatsAppMessage(params: {
  product: Product;
  categoryName?: string;
  subcategoryName?: string;
  productUrl?: string;
  origin?: string;
}): string {
  const { product, categoryName, subcategoryName, productUrl, origin } = params;
  const resolvedProductUrl =
    productUrl || toAbsoluteSiteUrl(`/product/${product.id}`, origin);
  const rawImg = getPrimaryImageUrl(product);
  const resolvedImgUrl = toAbsoluteSiteUrl(rawImg, origin);

  const lines: string[] = [
    `*${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle}*`,
    `Jewellery Design Enquiry`,
    ``,
    `*Design:* ${product.name}`,
    `*Code:* ${product.design_code}`,
    `*Category:* ${categoryName || "Jewellery Showcase"}`,
  ];

  if (subcategoryName) {
    lines.push(`*Subcategory:* ${subcategoryName}`);
  }
  if (product.purity) {
    lines.push(`*Gold Purity:* ${product.purity}`);
  }
  if (product.weight_grams) {
    lines.push(`*Approx. Weight:* ${product.weight_grams}`);
  }
  lines.push(
    `*Designed For:* ${
      product.gender === "Both" ? "Ladies & Gents" : product.gender
    }`
  );
  if (resolvedImgUrl) {
    lines.push(``, `*Image Preview:* ${resolvedImgUrl}`);
  }
  if (resolvedProductUrl) {
    lines.push(`*Design Link:* ${resolvedProductUrl}`);
  }

  return lines.join("\n");
}

export function buildWishlistWhatsAppMessage(params: {
  products: Product[];
  wishlistToken?: string;
  origin?: string;
}): string {
  const { products, wishlistToken, origin } = params;
  const lines: string[] = [
    `*${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle}*`,
    `Saved Wishlist Enquiry (${products.length} ${
      products.length === 1 ? "design" : "designs"
    })`,
    ...(wishlistToken ? [`Wishlist Ref: ${wishlistToken}`] : []),
    ``,
  ];

  products.forEach((p, idx) => {
    const link = toAbsoluteSiteUrl(`/product/${p.id}`, origin);
    const metaParts = [p.design_code, p.purity, p.weight_grams].filter(Boolean);
    lines.push(`${idx + 1}. *${p.name}* (${metaParts.join(" · ")})`);
    if (link) lines.push(`   ${link}`);
  });

  return lines.join("\n");
}

export function buildWhatsAppUrl(
  targetNumberDigits: string | undefined,
  message: string
): string {
  const clean = targetNumberDigits ? targetNumberDigits.replace(/\D/g, "") : "";
  const encoded = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
