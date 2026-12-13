import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { createR2PresignedPutUrl, isR2Configured } from "@/lib/r2";

const ALLOWED_FOLDERS = new Set(["products", "products/thumbs", "banners"]);

const ALLOWED_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "mp4",
  "webm",
  "mov",
]);

function randomHex(byteLength = 6): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function cleanFileKey(folder: string, originalName: string, contentType: string): {
  storagePath: string;
  isVideo: boolean;
} {
  const lastDot = originalName.lastIndexOf(".");
  const rawBase = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
  const rawExt = lastDot > 0 ? originalName.slice(lastDot + 1).toLowerCase() : "";

  const isVideo =
    contentType.startsWith("video/") || ["mp4", "webm", "mov"].includes(rawExt);
  const safeBase =
    rawBase.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 48) || "jewellery";
  const finalExt = ALLOWED_EXTENSIONS.has(rawExt)
    ? rawExt
    : isVideo
    ? "mp4"
    : "webp";

  const storagePath = `${folder}/${Date.now()}-${randomHex(5)}-${safeBase}.${finalExt}`;
  return { storagePath, isVideo };
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      fileName?: string;
      contentType?: string;
      fileSize?: number;
      folder?: string;
    };

    const fileName = body.fileName?.trim() || "jewellery.webp";
    const contentType = body.contentType?.trim() || "application/octet-stream";
    const fileSize = Number(body.fileSize || 0);
    const folder = ALLOWED_FOLDERS.has(body.folder || "")
      ? body.folder!
      : "products";

    const isImage = contentType.startsWith("image/");
    const isVideo =
      contentType === "video/mp4" ||
      contentType === "video/webm" ||
      contentType === "video/quicktime" ||
      /\.(mp4|webm|mov)$/i.test(fileName);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: "Only image or MP4/WebM/MOV video files are allowed." },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? 120 * 1024 * 1024 : 15 * 1024 * 1024;
    if (fileSize <= 0 || fileSize > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? "Video must be smaller than 120 MB."
            : "Image must be smaller than 15 MB.",
        },
        { status: 400 }
      );
    }

    if (!isR2Configured()) {
      return NextResponse.json({ mode: "proxy" });
    }

    const { storagePath } = cleanFileKey(folder, fileName, contentType);
    const presigned = await createR2PresignedPutUrl({
      storagePath,
      contentType,
      expiresInSeconds: 300,
    });

    return NextResponse.json({
      mode: "presigned",
      uploadUrl: presigned.uploadUrl,
      publicUrl: presigned.publicUrl,
      storagePath: presigned.storagePath,
      media_type: isVideo ? "video" : "image",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Presign failed." },
      { status: 500 }
    );
  }
}
