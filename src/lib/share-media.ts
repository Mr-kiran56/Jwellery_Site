import type { Product } from "./types";
import {
  buildProductWhatsAppMessage,
  buildWhatsAppUrl,
  toAbsoluteSiteUrl,
} from "./whatsapp";

function pickShareableImage(product: Product) {
  return (
    product.images.find((m) => m.media_type !== "video") || product.images[0]
  );
}

/**
 * Fetches the product image (preferring same-origin /api/media/ proxy to avoid R2 CORS)
 * and converts it into a clean JPEG File for maximum iOS/Android WhatsApp compatibility.
 */
async function buildShareableJpegFile(product: Product): Promise<File | null> {
  if (typeof window === "undefined") return null;
  const primary = pickShareableImage(product);
  if (!primary || primary.media_type === "video") return null;

  const candidateUrls: string[] = [];
  if (
    primary.storage_path &&
    (primary.storage_path.startsWith("products/") ||
      primary.storage_path.startsWith("banners/"))
  ) {
    candidateUrls.push(`/api/media/${primary.storage_path.replace(/^\/+/, "")}`);
  }
  if (primary.image_url) {
    candidateUrls.push(primary.image_url);
  }

  let blob: Blob | null = null;
  for (const url of candidateUrls) {
    try {
      const res = await fetch(url, { cache: "force-cache" });
      if (res.ok) {
        const fetched = await res.blob();
        if (fetched.size > 0 && fetched.type.startsWith("image/")) {
          blob = fetched;
          break;
        }
      }
    } catch {
      // Try next candidate URL
    }
  }

  if (!blob) return null;

  const safeCode = (product.design_code || "jewellery")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const fileName = `${safeCode || "design"}.jpg`;

  // Convert any image (especially WebP/PNG) to JPEG via canvas for WhatsApp iOS & Android support
  try {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });

      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
      const height = Math.max(1, Math.round((img.naturalHeight || 800) * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Ivory background prevents black fill if source PNG/WebP has transparent edges
        ctx.fillStyle = "#FAF8F3";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const jpegBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.92)
        );
        if (jpegBlob) {
          return new File([jpegBlob], fileName, { type: "image/jpeg" });
        }
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall back to original image blob if canvas conversion is unavailable
  }

  return new File([blob], fileName, { type: blob.type || "image/jpeg" });
}

export type ShareProductOutcome = "shared_file" | "shared_link" | "copied" | "whatsapp" | "cancelled";

/**
 * Shares a jewellery design with its real photo file + formatted specifications on supported
 * mobile browsers (Android/iOS -> WhatsApp), gracefully falling back to text/link share or clipboard.
 */
export async function shareProductWithPhoto(params: {
  product: Product;
  categoryName?: string;
  subcategoryName?: string;
  fallbackWhatsAppNumber?: string;
  openWhatsAppIfNoFileShare?: boolean;
}): Promise<ShareProductOutcome> {
  const {
    product,
    categoryName,
    subcategoryName,
    fallbackWhatsAppNumber,
    openWhatsAppIfNoFileShare = false,
  } = params;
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
  const title = `${product.name} (${product.design_code})`;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const file = await buildShareableJpegFile(product);
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          text: message,
        });
        return "shared_file";
      }

      if (!openWhatsAppIfNoFileShare) {
        await navigator.share({
          title,
          text: message,
          url: productUrl,
        });
        return "shared_link";
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  if (openWhatsAppIfNoFileShare) {
    const url = buildWhatsAppUrl(fallbackWhatsAppNumber, message);
    window.open(url, "_blank", "noopener,noreferrer");
    return "whatsapp";
  }

  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(message);
      return "copied";
    } catch {
      // Fallback to WhatsApp link window
    }
  }

  const url = buildWhatsAppUrl(fallbackWhatsAppNumber, message);
  window.open(url, "_blank", "noopener,noreferrer");
  return "whatsapp";
}
