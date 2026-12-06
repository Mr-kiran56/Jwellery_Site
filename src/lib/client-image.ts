export interface PreparedImage {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

/**
 * Reads natural image dimensions and compresses overly large files (>1600px or >1.5MB)
 * on the client before uploading so mobile & desktop browsing stays fast and crisp.
 */
export async function prepareImageForUpload(
  file: File,
  maxDimension = 1600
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
    file.size > 1.8 * 1024 * 1024;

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

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return {
      file,
      previewUrl: objectUrl,
      width: naturalWidth,
      height: naturalHeight,
    };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.88)
  );

  if (!blob) {
    return {
      file,
      previewUrl: objectUrl,
      width: naturalWidth,
      height: naturalHeight,
    };
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  const compressedFile = new File([blob], `${baseName}.webp`, {
    type: "image/webp",
  });

  URL.revokeObjectURL(objectUrl);
  return {
    file: compressedFile,
    previewUrl: URL.createObjectURL(compressedFile),
    width: targetWidth,
    height: targetHeight,
  };
}
