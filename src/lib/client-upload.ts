import { createThumbnailFile } from "./client-image";
import type { MediaType } from "./types";

export interface UploadedMediaResult {
  image_url: string;
  storage_path: string;
  thumbnail_url: string;
  media_type: MediaType;
}

async function uploadSingleFileDirect(
  file: File,
  folder: "products" | "products/thumbs" | "banners"
): Promise<{ image_url: string; storage_path: string; media_type: MediaType }> {
  const isVideo =
    file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
  const contentType =
    file.type || (isVideo ? "video/mp4" : "image/webp");

  const presignRes = await fetch("/api/upload/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      contentType,
      fileSize: file.size,
      folder,
    }),
  });

  if (presignRes.ok) {
    const presignData = (await presignRes.json()) as {
      mode: "presigned" | "proxy";
      uploadUrl?: string;
      publicUrl?: string;
      storagePath?: string;
      media_type?: MediaType;
    };

    if (
      presignData.mode === "presigned" &&
      presignData.uploadUrl &&
      presignData.publicUrl &&
      presignData.storagePath
    ) {
      try {
        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: file,
        });
        if (putRes.ok) {
          return {
            image_url: presignData.publicUrl,
            storage_path: presignData.storagePath,
            media_type: presignData.media_type || (isVideo ? "video" : "image"),
          };
        }
      } catch {
        // Fallback smoothly to server upload endpoint if browser CORS blocks direct PUT
      }
    }
  }

  // Fallback upload path (local dev mode or proxy fallback for smaller files)
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder === "banners" ? "banners" : "products");
  const fallbackRes = await fetch("/api/upload", { method: "POST", body: fd });
  if (!fallbackRes.ok) {
    const errData = (await fallbackRes.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(errData.error || `Failed to upload ${file.name}`);
  }
  const uploaded = (await fallbackRes.json()) as {
    image_url: string;
    storage_path: string;
    media_type?: MediaType;
  };
  return {
    image_url: uploaded.image_url,
    storage_path: uploaded.storage_path,
    media_type: uploaded.media_type || (isVideo ? "video" : "image"),
  };
}

/**
 * Compresses & uploads a product image (+ lightweight grid thumbnail) or video directly to R2.
 */
export async function uploadMediaFile(params: {
  file: File;
  folder: "products" | "banners";
  withThumbnail?: boolean;
}): Promise<UploadedMediaResult> {
  const main = await uploadSingleFileDirect(params.file, params.folder);

  let thumbnailUrl = main.image_url;
  if (
    params.withThumbnail &&
    main.media_type === "image" &&
    params.folder === "products"
  ) {
    const thumbFile = await createThumbnailFile(params.file, 480);
    if (thumbFile) {
      try {
        const thumbRes = await uploadSingleFileDirect(
          thumbFile,
          "products/thumbs"
        );
        thumbnailUrl = thumbRes.image_url;
      } catch {
        thumbnailUrl = main.image_url;
      }
    }
  }

  return {
    image_url: main.image_url,
    storage_path: main.storage_path,
    thumbnail_url: thumbnailUrl,
    media_type: main.media_type,
  };
}
