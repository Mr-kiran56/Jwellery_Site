export interface PreparedImage {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

async function renderResizedWebp(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  fileName: string,
  quality: number
): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", quality)
  );
  if (!blob) return null;

  const baseName = fileName.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}

/**
 * Reads natural image dimensions and compresses overly large files (>1400px or non-webp >1MB)
 * on the client before uploading so mobile & desktop browsing stays fast and free-tier safe.
 */
export async function prepareImageForUpload(
  file: File,
  maxDimension = 1400
): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Unable to read image: ${file.name}`));
    el.src = objectUrl;
  });

  const naturalWidth = img.naturalWidth || 800;
  const naturalHeight = img.naturalHeight || 800;

  const needsResize =
    naturalWidth > maxDimension ||
    naturalHeight > maxDimension ||
    file.size > 900 * 1024 ||
    file.type === "image/png";

  if (!needsResize) {
    return {
      file,
      previewUrl: objectUrl,
      width: naturalWidth,
      height: naturalHeight,
    };
  }

  const scale = Math.min(
    1,
    maxDimension / Math.max(naturalWidth, naturalHeight)
  );
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const compressedFile = await renderResizedWebp(
    img,
    targetWidth,
    targetHeight,
    file.name,
    0.86
  );

  if (!compressedFile) {
    return {
      file,
      previewUrl: objectUrl,
      width: naturalWidth,
      height: naturalHeight,
    };
  }

  URL.revokeObjectURL(objectUrl);
  return {
    file: compressedFile,
    previewUrl: URL.createObjectURL(compressedFile),
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Creates a lightweight 480px WebP grid thumbnail (~20-35 KB) alongside full product images
 * so listing cards load instantaneously on 4G/mobile and save CDN bandwidth.
 */
export async function createThumbnailFile(
  file: File,
  maxDimension = 480
): Promise<File | null> {
  if (!file.type.startsWith("image/")) return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Thumbnail decode error"));
      el.src = objectUrl;
    });

    const naturalWidth = img.naturalWidth || 480;
    const naturalHeight = img.naturalHeight || 480;
    if (naturalWidth <= maxDimension && naturalHeight <= maxDimension && file.size < 65 * 1024) {
      return null; // Original is already thumbnail-sized
    }

    const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));
    return await renderResizedWebp(img, targetWidth, targetHeight, `${file.name}-thumb`, 0.8);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
