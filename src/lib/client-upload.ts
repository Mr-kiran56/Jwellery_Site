import { createThumbnailFile } from "./client-image";
import type { MediaType } from "./types";

export interface UploadedMediaResult {
  image_url: string;
  storage_path: string;
  thumbnail_url: string;
  media_type: MediaType;
}

function putViaXhr(
  url: string,
  file: File,
  contentType: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Direct R2 upload returned HTTP ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Direct upload to Cloudflare R2 failed (network or CORS blocked)."
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error("Upload to Cloudflare R2 timed out."));
    };

    xhr.timeout = 300_000;
    xhr.send(file);
  });
}

async function uploadSingleFileDirect(
  file: File,
  folder: "products" | "products/thumbs" | "banners",
  onProgress?: (pct: number) => void
): Promise<{ image_url: string; storage_path: string; media_type: MediaType }> {
  const isVideo =
    file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
  const contentType = file.type || (isVideo ? "video/mp4" : "image/webp");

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

  if (!presignRes.ok) {
    const errBody = (await presignRes.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(
      errBody.error ||
        `Unable to prepare upload for ${file.name} (HTTP ${presignRes.status}).`
    );
  }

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
      await putViaXhr(presignData.uploadUrl, file, contentType, onProgress);
      return {
        image_url: presignData.publicUrl,
        storage_path: presignData.storagePath,
        media_type: presignData.media_type || (isVideo ? "video" : "image"),
      };
    } catch (directErr) {
      // Only fall back to serverless proxy for small files (<4 MB) because Vercel caps API bodies at 4.5 MB
      if (file.size > 4 * 1024 * 1024) {
        throw directErr instanceof Error
          ? directErr
          : new Error(`Failed direct R2 upload for ${file.name}.`);
      }
    }
  }

  // Local mode or small-file (<4 MB) fallback upload
  if (file.size > 4 * 1024 * 1024 && presignData.mode === "proxy") {
    throw new Error(
      "Files larger than 4 MB require Cloudflare R2 environment variables in Vercel Settings."
    );
  }

  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder === "banners" ? "banners" : "products");
  const fallbackRes = await fetch("/api/upload", { method: "POST", body: fd });
  if (!fallbackRes.ok) {
    const errData = (await fallbackRes.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(
      errData.error || `Failed to upload ${file.name} (HTTP ${fallbackRes.status}).`
    );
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
  onProgress?: (pct: number) => void;
}): Promise<UploadedMediaResult> {
  const main = await uploadSingleFileDirect(
    params.file,
    params.folder,
    params.onProgress
  );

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
